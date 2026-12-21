import { randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { PostgreSqlContainer } from '@testcontainers/postgresql'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { GenericContainer, Network, Wait } from 'testcontainers'
import type { AddressInfo } from 'node:net'
import type { StartedTestContainer } from 'testcontainers'

/** Renovate keeps these in step with the Compose files (see renovate.json). */
export const electricImage = 'electricsql/electric:1.8.1'
export const postgresImage = 'postgres:17-alpine'
export const mailpitImage = 'axllent/mailpit:v1.35.1'

const templateDatabase = 'cookbook_template'

const migrationsFolder = fileURLToPath(
  new URL('../../../drizzle', import.meta.url),
)

export type TestStackOptions = {
  /** Start ElectricSQL against the test database. */
  electric?: boolean
  /**
   * Publish ElectricSQL on this host port instead of a random one, so the
   * address survives restarting the container.
   */
  electricHostPort?: number
  /** Start Mailpit to receive the application's emails. */
  mailpit?: boolean
}

export type TestStack = {
  /** The migrated database ElectricSQL replicates. */
  databaseUrl: string
  /**
   * Maintenance database URL for `createIsolatedDatabase`, which clones the
   * migrated template.
   */
  adminDatabaseUrl: string
  electricUrl: string | null
  /** SMTP and HTTP API endpoints of Mailpit, when started. */
  mailpit: { smtpHost: string; smtpPort: number; apiUrl: string } | null
  /** Containers by role, for tests that stop and restart a service. */
  containers: { electric: StartedTestContainer | null }
  stop: () => Promise<void>
}

/**
 * Starts a disposable PostgreSQL with logical replication, applies the
 * Drizzle migrations and optionally starts ElectricSQL and Mailpit on a
 * private network. Credentials are generated per run; nothing is read from
 * `.env`. Testcontainers' reaper removes the containers if the process
 * crashes before `stop()` runs.
 */
export async function startTestStack(
  options: TestStackOptions = {},
): Promise<TestStack> {
  const network = await new Network().start()
  const password = randomBytes(16).toString('hex')
  const started: Array<StartedTestContainer> = []
  try {
    const postgres = await new PostgreSqlContainer(postgresImage)
      .withNetwork(network)
      .withNetworkAliases('postgres')
      .withDatabase('cookbook')
      .withUsername('cookbook')
      .withPassword(password)
      .withCommand(['postgres', '-c', 'wal_level=logical', '-c', 'fsync=off'])
      .start()
    started.push(postgres)
    const databaseUrl = postgres.getConnectionUri()

    const pool = new Pool({ connectionString: databaseUrl })
    try {
      await migrate(drizzle(pool), { migrationsFolder })
    } finally {
      await pool.end()
    }
    // PostgreSQL clones only databases without connections, so the template
    // is taken before ElectricSQL connects to the main database.
    const adminDatabaseUrl = withDatabase(databaseUrl, 'postgres')
    const admin = new Pool({ connectionString: adminDatabaseUrl })
    try {
      await admin.query(`CREATE DATABASE ${templateDatabase} TEMPLATE cookbook`)
    } finally {
      await admin.end()
    }

    let electric: StartedTestContainer | null = null
    if (options.electric) {
      electric = await new GenericContainer(electricImage)
        .withNetwork(network)
        .withEnvironment({
          DATABASE_URL: `postgresql://cookbook:${password}@postgres:5432/cookbook?sslmode=disable`,
          ELECTRIC_INSECURE: 'true',
        })
        .withExposedPorts(
          options.electricHostPort
            ? { container: 3000, host: options.electricHostPort }
            : 3000,
        )
        .withWaitStrategy(Wait.forHttp('/v1/health', 3000).forStatusCode(200))
        .start()
      started.push(electric)
    }

    let mailpit: TestStack['mailpit'] = null
    if (options.mailpit) {
      const container = await new GenericContainer(mailpitImage)
        .withEnvironment({
          MP_SMTP_AUTH_ACCEPT_ANY: '1',
          MP_SMTP_AUTH_ALLOW_INSECURE: '1',
        })
        .withExposedPorts(1025, 8025)
        .withWaitStrategy(Wait.forHttp('/livez', 8025).forStatusCode(200))
        .start()
      started.push(container)
      mailpit = {
        smtpHost: container.getHost(),
        smtpPort: container.getMappedPort(1025),
        apiUrl: `http://${container.getHost()}:${container.getMappedPort(8025)}`,
      }
    }

    return {
      databaseUrl,
      adminDatabaseUrl,
      electricUrl: electric
        ? `http://${electric.getHost()}:${electric.getMappedPort(3000)}`
        : null,
      mailpit,
      containers: { electric },
      stop: async () => {
        await Promise.all(
          started.reverse().map((container) => container.stop()),
        )
        await network.stop()
      },
    }
  } catch (error) {
    await Promise.allSettled(started.map((container) => container.stop()))
    await network.stop().catch(() => {})
    throw error
  }
}

function withDatabase(databaseUrl: string, name: string) {
  const url = new URL(databaseUrl)
  url.pathname = `/${name}`
  return url.toString()
}

/** Returns a TCP port that is free on the loopback interface right now. */
export async function findFreePort() {
  const server = createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  await new Promise((resolve) => server.close(resolve))
  return port
}

/**
 * Creates a database cloned from the migrated template and returns its URL.
 * Each integration test file works in its own database, so files cannot
 * see or delete each other's data. ElectricSQL does not replicate it.
 */
export async function createIsolatedDatabase(adminDatabaseUrl: string) {
  const name = `cookbook_${randomBytes(6).toString('hex')}`
  const admin = new Pool({ connectionString: adminDatabaseUrl })
  try {
    await admin.query(`CREATE DATABASE ${name} TEMPLATE ${templateDatabase}`)
  } finally {
    await admin.end()
  }
  return withDatabase(adminDatabaseUrl, name)
}

/**
 * The complete server configuration for a test run. Every variable the
 * application reads is set, so values from a developer's `.env` or shell
 * cannot change the result. Optional features are off.
 */
export function testServerEnvironment(stack: {
  databaseUrl: string
  electricUrl: string | null
  mailpit: TestStack['mailpit']
  baseUrl: string
}): Record<string, string> {
  return {
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    BETTER_AUTH_URL: stack.baseUrl,
    DATABASE_URL: stack.databaseUrl,
    ELECTRIC_URL: stack.electricUrl ?? '',
    RECIPE_PHOTO_IMPORT_DAILY_LIMIT: '',
    RECIPE_VISION_API_KEY: '',
    RECIPE_VISION_BASE_URL: '',
    RECIPE_VISION_MODEL: '',
    SMTP_FROM: 'Cookbook <no-reply@example.test>',
    SMTP_HOST: stack.mailpit?.smtpHost ?? 'smtp.example.test',
    SMTP_PASSWORD: 'test',
    SMTP_PORT: String(stack.mailpit?.smtpPort ?? 587),
    SMTP_SECURE: 'false',
    SMTP_USER: 'test',
  }
}
