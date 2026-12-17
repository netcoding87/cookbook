import { expect, it } from 'vitest'

// Throwaway: proves that a failing unit test fails only the `unit` check.
it('fails on purpose', () => {
  expect(1).toBe(2)
})
