import { describe, expect, it } from 'vitest'
import {
  createRecipeSearchMatcher,
  getRecipeSearchWords,
} from './recipe-search'
import type { Recipe } from './recipe'

const recipe: Recipe = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Käsespätzle',
  subtitle: 'Mit Röstzwiebeln',
  tags: ['vegetarisch', 'Allgäu'],
  ingredients: [
    { name: 'Bergkäse', amount: '200', unit: '1' },
    { name: 'Zwiebeln', amount: '2', unit: null },
  ],
  preparations: '<p>Mit Muskatnuss würzen und im Ofen gratinieren.</p>',
  source: 'Omas Kochbuch',
}

function matches(query: string, candidate: Recipe = recipe) {
  return createRecipeSearchMatcher(query)(candidate)
}

describe('recipe search', () => {
  it('requires every word, in any order and across fields', () => {
    expect(matches('zwiebel spätzle')).toBe(true)
    expect(matches('allgäu bergkäse röst')).toBe(true)
    expect(matches('spätzle tomate')).toBe(false)
  })

  it('matches parts of words in title, subtitle, tags, and ingredient names', () => {
    expect(matches('spätz')).toBe(true)
    expect(matches('röstzwiebel')).toBe(true)
    expect(matches('vegetar')).toBe(true)
    expect(matches('bergk')).toBe(true)
  })

  it('ignores letter case and diacritics', () => {
    expect(matches('kase')).toBe(true)
    expect(matches('KÄSE')).toBe(true)
    expect(matches('KASESPATZLE')).toBe(true)
    expect(
      matches('käse', { ...recipe, name: 'Kase', ingredients: [], tags: [] }),
    ).toBe(true)
  })

  it('does not search preparation, source, amounts, or units', () => {
    expect(matches('muskatnuss')).toBe(false)
    expect(matches('oma')).toBe(false)
    expect(matches('200')).toBe(false)
    expect(matches('1')).toBe(false)
  })

  it('does not match across field boundaries', () => {
    expect(matches('zwiebelnbergkäse')).toBe(false)
    expect(matches('allgäubergkäse')).toBe(false)
  })

  it('treats blank queries as no restriction', () => {
    expect(matches('')).toBe(true)
    expect(matches('   \t ')).toBe(true)
    expect(getRecipeSearchWords('  Käse  käse KASE ')).toEqual(['kase'])
  })

  it('handles recipes without optional fields', () => {
    const minimal: Recipe = { id: recipe.id, name: 'Suppe' }
    expect(matches('suppe', minimal)).toBe(true)
    expect(matches('suppe vegan', minimal)).toBe(false)
  })

  it('uses only the first 100 characters of a query', () => {
    expect(getRecipeSearchWords(`${'a'.repeat(100)} käse`)).toEqual([
      'a'.repeat(100),
    ])
  })
})
