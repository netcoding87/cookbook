import { tanstackConfig } from '@tanstack/eslint-config'

export default [
  ...tanstackConfig,
  {
    ignores: [
      'legacy/**',
      'src/routeTree.gen.ts',
      'src/components/ui/**',
      '.output/**',
      '*.config.js',
    ],
  },
]
