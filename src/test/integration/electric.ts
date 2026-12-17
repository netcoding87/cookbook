import { inject } from 'vitest'

/**
 * Switches this test file to the database ElectricSQL replicates. Call it at
 * module level, before the application's database module is imported. The
 * database is shared by all files that use it, so such tests must create
 * their own users and recipes with random identifiers and remove them.
 */
export function useElectricDatabase() {
  process.env.DATABASE_URL = inject('electricDatabaseUrl')
}
