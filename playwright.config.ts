import { defineConfig, devices } from '@playwright/test'

/** The production server of the end-to-end run, apart from `vite dev`. */
export const e2eBaseUrl = 'http://127.0.0.1:5372'

export default defineConfig({
  forbidOnly: !!process.env.CI,
  fullyParallel: false,
  globalSetup: './e2e/global-setup.ts',
  outputDir: 'test-results',
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      // A project web server starts after the global setup, so it inherits
      // the environment of the disposable services the setup started.
      webServer: {
        command: process.env.E2E_SKIP_BUILD
          ? 'node .output/server/index.mjs'
          : 'npm run build && node .output/server/index.mjs',
        gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
        reuseExistingServer: false,
        stderr: 'pipe',
        stdout: 'ignore',
        timeout: 240_000,
        url: e2eBaseUrl,
      },
    },
  ],
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }], ['github']]
    : [['list'], ['html', { open: 'never' }]],
  retries: process.env.CI ? 1 : 0,
  testDir: './e2e',
  timeout: 60_000,
  use: {
    baseURL: e2eBaseUrl,
    locale: 'de-DE',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
  },
  // Journeys share one stack; the synchronization outage stops ElectricSQL
  // for everyone, so they run one at a time.
  workers: 1,
})
