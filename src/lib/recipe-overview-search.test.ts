import { describe, expect, it } from 'vitest'
import {
  createRecipeOverviewSearch,
  getRecipeFilters,
  getRecipeSortOrder,
  parseRecipeOverviewSearch,
  validateRecipeOverviewSearch,
} from './recipe-overview-search'

describe('recipe overview search', () => {
  it('round-trips valid filters and sort order', () => {
    const search = {
      category: ['1', '11'],
      difficulty: ['easy', 'hard'],
      q: 'käse spätzle',
      rating: 4,
      sort: 'rating-desc',
      tag: ['vegan', 'schnell'],
    }

    const parsed = parseRecipeOverviewSearch(search)

    expect(parsed).toEqual(search)
    expect(
      createRecipeOverviewSearch(
        getRecipeFilters(parsed),
        getRecipeSortOrder(parsed),
        parsed.q,
      ),
    ).toEqual(search)
  })

  it('omits defaults so the default overview has no parameters', () => {
    expect(parseRecipeOverviewSearch({})).toEqual({})
    expect(
      parseRecipeOverviewSearch({
        category: [],
        difficulty: [],
        sort: 'title-asc',
        tag: [],
      }),
    ).toEqual({})
    expect(
      createRecipeOverviewSearch(
        { categories: [], difficulties: [], minimumRating: '', tags: [] },
        'title-asc',
      ),
    ).toEqual({})
  })

  it('drops invalid values field by field without failing', () => {
    expect(
      parseRecipeOverviewSearch({
        category: ['1', '999', { id: '2' }],
        difficulty: ['impossible', 'medium'],
        rating: 7,
        sort: 'newest',
        tag: ['', '  ', 'vegan', null],
        unrelated: 'value',
      }),
    ).toEqual({ category: ['1'], difficulty: ['medium'], tag: ['vegan'] })
    expect(
      parseRecipeOverviewSearch({
        category: 'not-a-list',
        difficulty: 42,
        rating: 'abc',
        sort: ['rating-asc'],
        tag: { name: 'vegan' },
      }),
    ).toEqual({})
    expect(parseRecipeOverviewSearch({ rating: 2.5 })).toEqual({})
    expect(parseRecipeOverviewSearch({ rating: true })).toEqual({})
  })

  it('accepts single values and numeric category IDs from hand-edited links', () => {
    expect(
      parseRecipeOverviewSearch({
        category: 3,
        difficulty: 'easy',
        rating: '2',
        tag: 'vegan',
      }),
    ).toEqual({
      category: ['3'],
      difficulty: ['easy'],
      rating: 2,
      tag: ['vegan'],
    })
  })

  it('trims the search term, limits it to 100 characters, and omits blanks', () => {
    expect(parseRecipeOverviewSearch({ q: '  käse  ' })).toEqual({ q: 'käse' })
    expect(parseRecipeOverviewSearch({ q: '   ' })).toEqual({})
    expect(parseRecipeOverviewSearch({ q: '' })).toEqual({})
    expect(parseRecipeOverviewSearch({ q: 'x'.repeat(150) })).toEqual({
      q: 'x'.repeat(100),
    })
    expect(parseRecipeOverviewSearch({ q: `${'x'.repeat(99)} y` })).toEqual({
      q: 'x'.repeat(99),
    })
  })

  it('ignores non-string search terms except numbers', () => {
    expect(parseRecipeOverviewSearch({ q: ['käse'] })).toEqual({})
    expect(parseRecipeOverviewSearch({ q: { term: 'käse' } })).toEqual({})
    expect(parseRecipeOverviewSearch({ q: null })).toEqual({})
    expect(parseRecipeOverviewSearch({ q: true })).toEqual({})
    expect(parseRecipeOverviewSearch({ q: 1990 })).toEqual({ q: '1990' })
  })

  it('keeps tags that no recipe currently has and removes duplicates', () => {
    expect(
      parseRecipeOverviewSearch({ tag: ['unknown-tag', 'unknown-tag'] }),
    ).toEqual({ tag: ['unknown-tag'] })
  })

  it('overrides every invalid raw value when used as route validation', () => {
    const raw = {
      category: ['999'],
      difficulty: ['impossible'],
      rating: 9,
      q: ['käse'],
      sort: 'bogus',
      tag: ['unbekannt'],
    }
    // The router merges validated search over the raw parent search.
    const merged = { ...raw, ...validateRecipeOverviewSearch(raw) }

    expect(merged).toStrictEqual({
      category: undefined,
      difficulty: undefined,
      q: undefined,
      rating: undefined,
      sort: undefined,
      tag: ['unbekannt'],
    })
  })

  it('maps search parameters to drawer filters', () => {
    expect(getRecipeFilters({ category: ['1'], rating: 3 })).toEqual({
      categories: ['1'],
      difficulties: [],
      minimumRating: '3',
      tags: [],
    })
    expect(getRecipeSortOrder({})).toBe('title-asc')
  })
})
