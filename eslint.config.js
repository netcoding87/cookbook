import { tanstackConfig } from '@tanstack/eslint-config'

export default [
  ...tanstackConfig,
  {
    ignores: [
      'legacy/**',
      'src/routeTree.gen.ts',
      'src/components/ui/**',
      '.output/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '*.config.js',
    ],
  },
]
