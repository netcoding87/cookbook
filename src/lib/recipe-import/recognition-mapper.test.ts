import { describe, expect, it } from 'vitest'
import { parseIngredient } from './ingredients'
import { RecipeImportError } from './model'
import { toRecognizedRecipeDraft } from './recognition-mapper'
import type { RecognizedRecipe } from './recognition-schema'

const recognized: RecognizedRecipe = {
  recipeFound: true,
  name: ' Apfelkuchen ',
  subtitle: 'Wie bei Oma',
  servings: '12 Stücke',
  preparationTime: 'PT20M',
  cookingTime: 'PT1H',
  restTime: null,
  ingredients: ['200 g Mehl', '3 Eier', ' ', 'Salz und Pfeffer'],
  steps: ['Mehl sieben.', 'Teig kneten.'],
}

function codeOf(run: () => unknown) {
  try {
    run()
  } catch (error) {
    return error instanceof RecipeImportError
      ? `${error.code}: ${error.detail}`
      : 'other'
  }
  return null
}

describe('toRecognizedRecipeDraft', () => {
  it('maps a full result', () => {
    expect(toRecognizedRecipeDraft(recognized)).toEqual({
      name: 'Apfelkuchen',
      subtitle: 'Wie bei Oma',
      tags: [],
      category: null,
      rating: null,
      difficulty: null,
      servings: '12 Stücke',
      preparationTime: '20 Min.',
      cookingTime: '1 Std.',
      restTime: null,
      ingredients: [
        parseIngredient('200 g Mehl'),
        { amount: '3', unit: null, name: 'Eier' },
        { amount: null, unit: null, name: 'Salz und Pfeffer' },
      ],
      preparations: '<ol><li>Mehl sieben.</li><li>Teig kneten.</li></ol>',
      source: null,
    })
  })

  it('leaves missing optional values empty', () => {
    const draft = toRecognizedRecipeDraft({
      ...recognized,
      subtitle: null,
      servings: null,
      preparationTime: null,
      cookingTime: null,
      ingredients: [],
      steps: [],
    })
    expect(draft).toMatchObject({
      subtitle: null,
      servings: null,
      preparationTime: null,
      cookingTime: null,
      ingredients: [],
      preparations: null,
    })
  })

  it('drops invalid durations', () => {
    expect(
      toRecognizedRecipeDraft({ ...recognized, preparationTime: '20 Minuten' })
        .preparationTime,
    ).toBeNull()
  })

  it('reports a photo without a recipe', () => {
    expect(
      codeOf(() =>
        toRecognizedRecipeDraft({ ...recognized, recipeFound: false }),
      ),
    ).toBe('no-recipe: model reported no recipe')
  })

  it('reports a recipe without a name', () => {
    expect(
      codeOf(() => toRecognizedRecipeDraft({ ...recognized, name: '  ' })),
    ).toBe('no-recipe: model returned no name')
  })

  it('escapes and sanitizes markup in steps', () => {
    const draft = toRecognizedRecipeDraft({
      ...recognized,
      steps: ['<img src=x onerror=alert(1)>Backen'],
    })
    expect(draft.preparations).not.toContain('<img')
    expect(draft.preparations).toContain('Backen')
  })
})
