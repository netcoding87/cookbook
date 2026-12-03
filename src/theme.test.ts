import { describe, expect, it } from 'vitest'
import { system } from './theme'

describe('theme', () => {
  it('keeps gray tokens linked to the corresponding taupe tokens', () => {
    for (const shade of [
      50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950,
    ]) {
      expect(system.token(`colors.gray.${shade}`)).toBe(
        system.token.var(`colors.taupe.${shade}`),
      )
    }
  })
})
