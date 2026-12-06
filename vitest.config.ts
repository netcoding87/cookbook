import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: [
      'src/**/*.test.{ts,tsx}',
      'scripts/legacy-migration/**/*.test.mjs',
    ],
    setupFiles: ['./src/test/setup.ts'],
  },
})
