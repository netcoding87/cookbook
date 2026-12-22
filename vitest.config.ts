import { defineConfig } from 'vitest/config'

const integrationTests = 'src/**/*.integration.test.ts'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    coverage: {
      exclude: [
        '**/*.test.{ts,tsx}',
        'src/components/ui/**',
        'src/routeTree.gen.ts',
        'src/test/**',
      ],
      include: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
      provider: 'v8',
      reporter: ['text-summary', 'html', 'lcov', 'json-summary'],
    },
    projects: [
      {
        extends: true,
        test: {
          // Node 25+ defines its own localStorage (undefined without
          // --localstorage-file), which hides the jsdom Web Storage.
          execArgv: ['--no-experimental-webstorage'],
          exclude: [integrationTests],
          include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
          name: 'unit',
          // Long interaction tests in jsdom need more than 5 s on small CI runners.
          testTimeout: 15_000,
          setupFiles: ['./src/test/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          globalSetup: ['./src/test/integration/global-setup.ts'],
          hookTimeout: 60_000,
          include: [integrationTests],
          name: 'integration',
          setupFiles: ['./src/test/integration/setup.ts'],
          testTimeout: 30_000,
        },
      },
    ],
  },
})
