import { defineConfig } from 'vitest/config'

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
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    setupFiles: ['./src/test/setup.ts'],
  },
})
