import 'dotenv/config'
import pg from 'pg'
import {
  localSeedDatabaseUrl,
  seedRecipes,
  SeedError,
} from '../src/lib/seed-recipes.ts'

async function main() {
  const [email, ...extra] = process.argv.slice(2)
  if (!email || extra.length)
    throw new SeedError('Provide exactly one existing user email.')
  const connectionString = localSeedDatabaseUrl(process.env.DATABASE_URL)
  const pool = new pg.Pool({ connectionString })
  try {
    const client = await pool.connect()
    try {
      const inserted = await seedRecipes(
        { query: (text, values) => client.query(text, values) },
        email,
      )
      console.log(
        `Seed complete: ${inserted} recipes added; ${10 - inserted} already existed.`,
      )
    } finally {
      client.release()
    }
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  if (error instanceof SeedError) {
    console.error(`Seed failed: ${error.message}`)
  } else {
    const code =
      error &&
      typeof error === 'object' &&
      'code' in error &&
      typeof error.code === 'string' &&
      /^[A-Z0-9_]+$/.test(error.code)
        ? ` (${error.code})`
        : ''
    console.error(`Seed failed: database operation failed${code}.`)
  }
  process.exitCode = 1
})
