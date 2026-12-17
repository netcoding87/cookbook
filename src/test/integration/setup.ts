import { inject } from 'vitest'
import { testServerEnvironment } from '@/test/environment/stack'

// Runs before each integration test file is imported, so application
// modules read the disposable services and never a local `.env`.
Object.assign(
  process.env,
  testServerEnvironment({
    baseUrl: 'http://localhost:5371',
    databaseUrl: inject('databaseUrl'),
    electricUrl: inject('electricUrl'),
    mailpit: null,
  }),
)
