import type { Recipe, RecipeIngredient } from '@/lib/recipe'

export const recipeSearchMaxLength = 100

/** Separates fields so a word cannot match across a field boundary. */
const fieldSeparator = '\n'

/** Lowercases and removes diacritics, so "Käse" and "kase" compare equal. */
export function normalizeSearchText(text: string) {
  return text.toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '')
}

export function getRecipeSearchWords(query: string) {
  return [
    ...new Set(
      normalizeSearchText(query.slice(0, recipeSearchMaxLength))
        .split(/\s+/)
        .filter(Boolean),
    ),
  ]
}

type SearchableRecipe = Pick<Recipe, 'name' | 'subtitle' | 'tags'> & {
  ingredients?: Array<Pick<RecipeIngredient, 'name'>> | null
}

function getSearchableText(recipe: SearchableRecipe) {
  return normalizeSearchText(
    [
      recipe.name,
      recipe.subtitle ?? '',
      ...(recipe.tags ?? []),
      ...(recipe.ingredients ?? []).map((ingredient) => ingredient.name),
    ].join(fieldSeparator),
  )
}

/**
 * Returns a predicate that matches recipes containing every query word in
 * their title, subtitle, tags, or ingredient names. A blank query matches all.
 */
export function createRecipeSearchMatcher(query: string) {
  const words = getRecipeSearchWords(query)
  if (words.length === 0) return () => true
  return (recipe: SearchableRecipe) => {
    const text = getSearchableText(recipe)
    return words.every((word) => text.includes(word))
  }
}
