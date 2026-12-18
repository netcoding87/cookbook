import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'
import { afterAll, describe, expect, inject, it, vi } from 'vitest'
import { migrateOnStart } from '@/db/migrate-on-start.server'

const migrationsFolder = fileURLToPath(
  new URL('../../drizzle', import.meta.url),
)
const journal = JSON.parse(
  readFileSync(`${migrationsFolder}/meta/_journal.json`, 'utf8'),
) as { entries: Array<unknown> }

/** Creates an empty database, unlike the migrated per-file database. */
async function createEmptyDatabase() {
  const adminUrl = inject('adminDatabaseUrl')
  const name = `cookbook_empty_${randomBytes(6).toString('hex')}`
  const admin = new Pool({ connectionString: adminUrl })
  try {
    await admin.query(`CREATE DATABASE ${name}`)
  } finally {
    await admin.end()
  }
  const url = new URL(adminUrl)
  url.pathname = `/${name}`
  return url.toString()
}

describe('migrateOnStart integration', () => {
  const pools: Array<Pool> = []

  afterAll(async () => {
    await Promise.all(pools.map((pool) => pool.end()))
  })

  it('applies every migration once when two instances start together', async () => {
    const connectionString = await createEmptyDatabase()
    const exit = vi.fn()
    const options = {
      connectionString,
      exit,
      logError: vi.fn(),
      logInfo: vi.fn(),
      migrationsFolder,
    }

    await Promise.all([migrateOnStart(options), migrateOnStart(options)])

    expect(exit).not.toHaveBeenCalled()
    const pool = new Pool({ connectionString })
    pools.push(pool)
    const applied = await pool.query<{ hash: string }>(
      'SELECT hash FROM drizzle.__drizzle_migrations',
    )
    expect(applied.rowCount).toBe(journal.entries.length)
    expect(new Set(applied.rows.map((row) => row.hash)).size).toBe(
      journal.entries.length,
    )
    const recipeTable = await pool.query(
      "SELECT to_regclass('public.recipes') AS name",
    )
    expect(recipeTable.rows[0].name).toBe('recipes')
  })

  it('leaves an up-to-date database unchanged', async () => {
    const connectionString = await createEmptyDatabase()
    const options = {
      connectionString,
      exit: vi.fn(),
      logError: vi.fn(),
      logInfo: vi.fn(),
      migrationsFolder,
    }
    await migrateOnStart(options)

    await migrateOnStart(options)

    expect(options.exit).not.toHaveBeenCalled()
    const pool = new Pool({ connectionString })
    pools.push(pool)
    const applied = await pool.query(
      'SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations',
    )
    expect(applied.rows[0].count).toBe(journal.entries.length)
  })
})
