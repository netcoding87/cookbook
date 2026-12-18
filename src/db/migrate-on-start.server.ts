import { resolve } from 'node:path'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Client } from 'pg'

/**
 * Key of the PostgreSQL advisory lock that serializes migration runs, so
 * instances starting at the same time never apply a migration twice.
 */
export const migrationLockKey = 7_301_842_215

/** The single connection a migration run holds its lock on. */
export type MigrationConnection = {
  query: (text: string, values?: Array<unknown>) => Promise<unknown>
  end: () => Promise<void>
}

export type MigrateOnStartOptions = {
  connectionString: string
  /** Directory of the generated Drizzle migrations. */
  migrationsFolder?: string
  connect?: (connectionString: string) => Promise<MigrationConnection>
  runMigrations?: (
    connection: MigrationConnection,
    migrationsFolder: string,
  ) => Promise<void>
  /** Ends the process after a failed migration. */
  exit?: (code: number) => void
  logError?: (message: string) => void
  logInfo?: (message: string) => void
}

async function connectClient(connectionString: string) {
  const client = new Client({ connectionString })
  await client.connect()
  return client
}

async function runDrizzleMigrations(
  connection: MigrationConnection,
  migrationsFolder: string,
) {
  await migrate(drizzle(connection as Client), { migrationsFolder })
}

function describeError(error: unknown, connectionString: string) {
  const message = error instanceof Error ? error.message : String(error)
  return connectionString
    ? message.replaceAll(connectionString, '[DATABASE_URL]')
    : message
}

/**
 * Applies all pending migrations on a dedicated connection that holds the
 * migration lock. A failure is logged without the connection string and ends
 * the process, so the application never serves an unmigrated schema.
 */
export async function migrateOnStart({
  connectionString,
  migrationsFolder = resolve(process.cwd(), 'drizzle'),
  connect = connectClient,
  runMigrations = runDrizzleMigrations,
  exit = (code) => process.exit(code),
  logError = (message) => console.error(message),
  logInfo = (message) => console.info(message),
}: MigrateOnStartOptions) {
  let connection: MigrationConnection | undefined
  try {
    if (!connectionString) throw new Error('DATABASE_URL is required')
    connection = await connect(connectionString)
    await connection.query('SELECT pg_advisory_lock($1)', [migrationLockKey])
    try {
      await runMigrations(connection, migrationsFolder)
    } finally {
      // Ending the connection releases the lock as well; an unlock failure
      // must not hide the migration result.
      await connection
        .query('SELECT pg_advisory_unlock($1)', [migrationLockKey])
        .catch(() => undefined)
    }
    logInfo('Datenbankmigrationen sind aktuell.')
  } catch (error) {
    logError(
      `Datenbankmigration fehlgeschlagen: ${describeError(error, connectionString)}`,
    )
    exit(1)
    throw error
  } finally {
    await connection?.end().catch(() => undefined)
  }
}
