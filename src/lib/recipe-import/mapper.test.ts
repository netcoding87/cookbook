import { describe, expect, it } from 'vitest'
import { toRecipeImportDraft } from './mapper'
import { RecipeImportError } from './model'

describe('toRecipeImportDraft', () => {
  it('trims values and drops empty entries', () => {
    const draft = toRecipeImportDraft({
      name: '  Kartoffelsuppe ',
      subtitle: '   ',
      tags: [' Suppe ', '', 'Suppe', 'Winter'],
      servings: ' 4 ',
      ingredients: [
        { name: ' Kartoffeln ', amount: ' 500 ', unit: '7' },
        { name: '  ', amount: '1', unit: null },
      ],
      source: ' https://example.com/suppe ',
    })

    expect(draft).toMatchObject({
      name: 'Kartoffelsuppe',
      subtitle: null,
      tags: ['Suppe', 'Winter'],
      servings: '4',
      ingredients: [{ name: 'Kartoffeln', amount: '500', unit: '7' }],
      source: 'https://example.com/suppe',
      rating: null,
    })
  })

  it('sanitizes the preparation', () => {
    const draft = toRecipeImportDraft({
      name: 'Suppe',
      preparations:
        '<ol><li onclick="x()">Kochen</li></ol><script>alert(1)</script>',
    })
    expect(draft.preparations).toBe('<ol><li>Kochen</li></ol>')
  })

  it('treats a preparation without content as empty', () => {
    expect(
      toRecipeImportDraft({ name: 'Suppe', preparations: '<script></script>' })
        .preparations,
    ).toBeNull()
  })

  it('rejects a missing name as unsupported', () => {
    expect(() => toRecipeImportDraft({ name: '  ' })).toThrow(RecipeImportError)
    try {
      toRecipeImportDraft({ name: '' })
    } catch (error) {
      expect((error as RecipeImportError).code).toBe('unsupported')
    }
  })

  it('leaves optional fields empty', () => {
    expect(toRecipeImportDraft({ name: 'Suppe' })).toEqual({
      name: 'Suppe',
      subtitle: null,
      tags: [],
      category: null,
      rating: null,
      difficulty: null,
      servings: null,
      preparationTime: null,
      cookingTime: null,
      restTime: null,
      ingredients: [],
      preparations: null,
      source: null,
    })
  })
})
