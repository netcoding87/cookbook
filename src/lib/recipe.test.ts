import { describe, expect, it } from 'vitest'
import { recipeSchema } from './recipe'

describe('recipe validation', () => {
  const id = 'b08b2b86-284a-4739-81da-c85b947c2ab7'

  it('rejects whitespace-only names', () => {
    expect(recipeSchema.safeParse({ id, name: '   ' }).success).toBe(false)
  })

  it('trims names without imposing uniqueness', () => {
    expect(recipeSchema.parse({ id, name: ' Suppe ' }).name).toBe('Suppe')
    expect(
      recipeSchema.safeParse({
        id: 'c08b2b86-284a-4739-81da-c85b947c2ab7',
        name: 'Suppe',
      }).success,
    ).toBe(true)
  })
})
