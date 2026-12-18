import { definePlugin } from 'nitro'
import { migrateOnStart } from '@/db/migrate-on-start.server'

type MigrationPluginOptions = {
  /** True in the Vite development server, where migrations stay manual. */
  dev: boolean
  migrate: () => Promise<void>
}

/**
 * Returns the migration promise in the production server. Nitro treats a
 * plugin that returns a promise as asynchronous and holds every request until
 * it resolved, so no request reaches an unmigrated schema.
 */
export function createMigrationPlugin({
  dev,
  migrate,
}: MigrationPluginOptions) {
  return () => (dev ? undefined : migrate())
}

export default definePlugin(
  createMigrationPlugin({
    dev: !!import.meta.dev,
    migrate: () =>
      migrateOnStart({ connectionString: process.env.DATABASE_URL ?? '' }),
  }),
)
