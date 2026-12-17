import { inject, vi } from 'vitest'
import {
  createIsolatedDatabase,
  testServerEnvironment,
} from '@/test/environment/stack'

// Runs before each integration test file is imported: the file gets its own
// database cloned from the migrated template, and application modules read
// the disposable services and never a local `.env`. A file that needs
// ElectricSQL switches to the replicated database with `useElectricDatabase`.
Object.assign(
  process.env,
  testServerEnvironment({
    baseUrl: 'http://localhost:5371',
    databaseUrl: await createIsolatedDatabase(inject('adminDatabaseUrl')),
    electricUrl: inject('electricUrl'),
    mailpit: null,
  }),
)

// No integration test reaches an SMTP server; sent emails are captured.
vi.mock('nodemailer', async () => {
  const { emailMocks } = await import('./email')
  return { default: { createTransport: () => emailMocks } }
})
