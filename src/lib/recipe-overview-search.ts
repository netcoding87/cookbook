import { z } from 'zod'
import { difficultyLabels, recipeCategories } from '@/lib/recipe-options'
import { recipeSearchMaxLength } from '@/lib/recipe-search'

export const recipeSortOrders = [
  'title-asc',
  'title-desc',
  'category-asc',
  'category-desc',
  'rating-desc',
  'rating-asc',
  'difficulty-asc',
  'difficulty-desc',
] as const

export type RecipeSortOrder = (typeof recipeSortOrders)[number]

export const defaultRecipeSortOrder: RecipeSortOrder = 'title-asc'

export type RecipeOverviewSearch = {
  category?: Array<string>
  difficulty?: Array<string>
  q?: string
  rating?: number
  sort?: RecipeSortOrder
  tag?: Array<string>
}

export const recipeOverviewSearchDefaults = {
  category: [],
  difficulty: [],
  q: '',
  sort: defaultRecipeSortOrder,
  tag: [],
} satisfies RecipeOverviewSearch

export type RecipeFilters = {
  categories: Array<string>
  difficulties: Array<string>
  minimumRating: string
  tags: Array<string>
}

const categoryIds = new Set<string>(recipeCategories.map(({ id }) => id))
const difficultyIds = new Set<string>(Object.keys(difficultyLabels))

const listItemSchema = z.union([
  z.string(),
  z.number().transform((value) => String(value)),
])
const ratingSchema = z.coerce.number().int().min(1).max(5)
const sortSchema = z.enum(recipeSortOrders)

function parseList(
  value: unknown,
  isValid: (item: string) => boolean,
): Array<string> {
  const items = Array.isArray(value) ? value : [value]
  const values: Array<string> = []
  for (const item of items) {
    const parsed = listItemSchema.safeParse(item)
    if (!parsed.success) continue
    const trimmed = parsed.data.trim()
    if (trimmed && isValid(trimmed) && !values.includes(trimmed))
      values.push(trimmed)
  }
  return values
}

function parseQuery(value: unknown) {
  const parsed = listItemSchema.safeParse(value)
  if (!parsed.success) return ''
  return parsed.data.trim().slice(0, recipeSearchMaxLength).trim()
}

/**
 * Parses overview search parameters tolerantly: invalid or unknown values are
 * dropped field by field instead of failing, and defaults are omitted.
 */
export function parseRecipeOverviewSearch(
  search: Record<string, unknown>,
): RecipeOverviewSearch {
  const result: RecipeOverviewSearch = {}
  const category = parseList(search.category, (id) => categoryIds.has(id))
  const difficulty = parseList(search.difficulty, (id) => difficultyIds.has(id))
  const tag = parseList(search.tag, () => true)
  const rating =
    typeof search.rating === 'string' || typeof search.rating === 'number'
      ? ratingSchema.safeParse(search.rating)
      : null
  const sort = sortSchema.safeParse(search.sort)
  const query = parseQuery(search.q)

  if (category.length) result.category = category
  if (difficulty.length) result.difficulty = difficulty
  if (query) result.q = query
  if (rating?.success) result.rating = rating.data
  if (sort.success && sort.data !== defaultRecipeSortOrder)
    result.sort = sort.data
  if (tag.length) result.tag = tag
  return result
}

/**
 * Route `validateSearch` for the overview. TanStack Router merges a route's
 * validated search over the raw search of its parent routes, so every known
 * key is returned explicitly; an omitted key would let its raw, invalid value
 * through.
 */
export function validateRecipeOverviewSearch(
  search: Record<string, unknown>,
): RecipeOverviewSearch {
  return {
    category: undefined,
    difficulty: undefined,
    q: undefined,
    rating: undefined,
    sort: undefined,
    tag: undefined,
    ...parseRecipeOverviewSearch(search),
  }
}

export function getRecipeFilters(search: RecipeOverviewSearch): RecipeFilters {
  return {
    categories: [...(search.category ?? [])],
    difficulties: [...(search.difficulty ?? [])],
    minimumRating: search.rating == null ? '' : String(search.rating),
    tags: [...(search.tag ?? [])],
  }
}

export function getRecipeSortOrder(
  search: RecipeOverviewSearch,
): RecipeSortOrder {
  return search.sort ?? defaultRecipeSortOrder
}

export function createRecipeOverviewSearch(
  filters: RecipeFilters,
  sortOrder: RecipeSortOrder,
  query = '',
): RecipeOverviewSearch {
  return parseRecipeOverviewSearch({
    category: filters.categories,
    difficulty: filters.difficulties,
    q: query,
    rating: filters.minimumRating || undefined,
    sort: sortOrder,
    tag: filters.tags,
  })
}
