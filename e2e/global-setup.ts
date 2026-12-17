import { e2eBaseUrl } from '../playwright.config'
import {
  findFreePort,
  startTestStack,
  testServerEnvironment,
} from '../src/test/environment/stack'

/**
 * Starts PostgreSQL, ElectricSQL and Mailpit for the run and exports the
 * complete server configuration. The project web server and the test
 * workers start afterwards and inherit it; nothing comes from `.env`.
 */
export default async function globalSetup() {
  const stack = await startTestStack({
    electric: true,
    electricHostPort: await findFreePort(),
    mailpit: true,
  })
  const port = new URL(e2eBaseUrl).port
  Object.assign(process.env, {
    ...testServerEnvironment({ ...stack, baseUrl: e2eBaseUrl }),
    E2E_ELECTRIC_CONTAINER_ID: stack.containers.electric?.getId() ?? '',
    E2E_MAILPIT_URL: stack.mailpit?.apiUrl ?? '',
    HOST: '127.0.0.1',
    NITRO_PORT: port,
    PORT: port,
  })
  return () => stack.stop()
}
