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

  it('accepts optional recipe details and ordered ingredients', () => {
    const recipe = recipeSchema.parse({
      id,
      name: 'Suppe',
      category: '11',
      rating: 5,
      difficulty: 'medium',
      servings: '1 Blech',
      preparationTime: 'über Nacht',
      ingredients: [
        { name: ' Salz ', amount: null, unit: null },
        { name: 'Mehl', amount: '½', unit: '7' },
      ],
      tags: ['vegetarisch'],
    })
    expect(recipe.ingredients).toEqual([
      { name: 'Salz', amount: null, unit: null },
      { name: 'Mehl', amount: '½', unit: '7' },
    ])
    expect(recipe.preparationTime).toBe('über Nacht')
  })

  it.each([
    { category: 'unknown' },
    { rating: 0 },
    { rating: 6 },
    { rating: 2.5 },
    { difficulty: 'unknown' },
    { ingredients: [{ name: ' ', amount: null, unit: null }] },
    { ingredients: [{ name: 'Salz', amount: null, unit: 'unknown' }] },
  ])('rejects invalid recipe details: %o', (details) => {
    expect(
      recipeSchema.safeParse({ id, name: 'Suppe', ...details }).success,
    ).toBe(false)
  })
})
