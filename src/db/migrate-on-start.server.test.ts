import { describe, expect, it, vi } from 'vitest'
import { migrateOnStart, migrationLockKey } from './migrate-on-start.server'
import type {
  MigrateOnStartOptions,
  MigrationConnection,
} from './migrate-on-start.server'

const connectionString = 'postgresql://cookbook:secret@db.internal:5432/app'

function setup(overrides: Partial<MigrateOnStartOptions> = {}) {
  const calls: Array<string> = []
  const connection: MigrationConnection = {
    query: vi.fn((text: string) => {
      calls.push(text)
      return Promise.resolve()
    }),
    end: vi.fn(() => {
      calls.push('end')
      return Promise.resolve()
    }),
  }
  const options = {
    connectionString,
    migrationsFolder: '/app/drizzle',
    connect: vi.fn(() => {
      calls.push('connect')
      return Promise.resolve(connection)
    }),
    runMigrations: vi.fn(() => {
      calls.push('migrate')
      return Promise.resolve()
    }),
    exit: vi.fn(),
    logError: vi.fn(),
    logInfo: vi.fn(),
    ...overrides,
  } satisfies MigrateOnStartOptions
  return { calls, connection, options }
}

describe('migrateOnStart', () => {
  it('migrates under the advisory lock and closes its connection', async () => {
    const { calls, connection, options } = setup()

    await migrateOnStart(options)

    expect(options.connect).toHaveBeenCalledWith(connectionString)
    expect(options.runMigrations).toHaveBeenCalledWith(
      connection,
      '/app/drizzle',
    )
    expect(calls).toEqual([
      'connect',
      'SELECT pg_advisory_lock($1)',
      'migrate',
      'SELECT pg_advisory_unlock($1)',
      'end',
    ])
    expect(connection.query).toHaveBeenCalledWith(
      'SELECT pg_advisory_lock($1)',
      [migrationLockKey],
    )
    expect(options.logInfo).toHaveBeenCalledWith(
      'Datenbankmigrationen sind aktuell.',
    )
    expect(options.exit).not.toHaveBeenCalled()
  })

  it('stays pending until the migrations finished', async () => {
    let finish = () => {}
    const migrations = new Promise<void>((resolve) => {
      finish = resolve
    })
    const { options } = setup({ runMigrations: () => migrations })
    let settled = false

    const run = migrateOnStart(options).then(() => {
      settled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(settled).toBe(false)

    finish()
    await run
    expect(settled).toBe(true)
  })

  it('logs a failed migration without the connection string and exits', async () => {
    const failure = new Error(
      `relation "recipe" already exists (${connectionString})`,
    )
    const { calls, options } = setup({
      runMigrations: () => Promise.reject(failure),
    })

    await expect(migrateOnStart(options)).rejects.toBe(failure)

    expect(options.exit).toHaveBeenCalledWith(1)
    expect(options.logError).toHaveBeenCalledWith(
      'Datenbankmigration fehlgeschlagen: relation "recipe" already exists ([DATABASE_URL])',
    )
    expect(vi.mocked(options.logError).mock.calls[0][0]).not.toContain('secret')
    expect(calls).toEqual([
      'connect',
      'SELECT pg_advisory_lock($1)',
      'SELECT pg_advisory_unlock($1)',
      'end',
    ])
    expect(options.logInfo).not.toHaveBeenCalled()
  })

  it('exits when the database cannot be reached', async () => {
    const { options } = setup({
      connect: () => Promise.reject(new Error('connect ECONNREFUSED')),
    })

    await expect(migrateOnStart(options)).rejects.toThrow('ECONNREFUSED')

    expect(options.runMigrations).not.toHaveBeenCalled()
    expect(options.exit).toHaveBeenCalledWith(1)
    expect(options.logError).toHaveBeenCalledWith(
      'Datenbankmigration fehlgeschlagen: connect ECONNREFUSED',
    )
  })

  it('exits without a connection string', async () => {
    const { options } = setup({ connectionString: '' })

    await expect(migrateOnStart(options)).rejects.toThrow(
      'DATABASE_URL is required',
    )

    expect(options.connect).not.toHaveBeenCalled()
    expect(options.exit).toHaveBeenCalledWith(1)
  })

  it('reports the migration result even when unlocking fails', async () => {
    const { connection, options } = setup()
    vi.mocked(connection.query).mockImplementation((text: string) =>
      text.includes('unlock')
        ? Promise.reject(new Error('connection lost'))
        : Promise.resolve(),
    )

    await migrateOnStart(options)

    expect(options.exit).not.toHaveBeenCalled()
    expect(connection.end).toHaveBeenCalled()
  })
})
