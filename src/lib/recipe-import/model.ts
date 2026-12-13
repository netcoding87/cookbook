import type { Recipe, RecipeIngredient } from '@/lib/recipe'

/** Source-independent recipe data produced by every import source. */
export type ImportedRecipe = {
  name: string
  subtitle?: string | null
  tags?: Array<string>
  category?: string | null
  difficulty?: Recipe['difficulty']
  servings?: string | null
  preparationTime?: string | null
  cookingTime?: string | null
  restTime?: string | null
  ingredients?: Array<RecipeIngredient>
  /** Preparation as HTML; sanitized by the mapper. */
  preparations?: string | null
  source?: string | null
}

/** Imported recipe values ready to prefill a new recipe draft. */
export type RecipeImportDraft = Omit<Recipe, 'id' | 'revision' | 'hasImage'>

export type RecipeImportImage = { contentType: string; data: string }

export type RecipeImportResult = {
  recipe: RecipeImportDraft
  image?: RecipeImportImage
  imageFailed?: boolean
}

export const recipeImportErrorCodes = [
  'invalid-url',
  'share-unavailable',
  'fetch-failed',
  'blocked-address',
  'unsupported',
  'rate-limited',
  'unexpected',
] as const

export type RecipeImportErrorCode = (typeof recipeImportErrorCodes)[number]

export const recipeImportErrorMessages: Record<RecipeImportErrorCode, string> =
  {
    'invalid-url':
      'Bitte einen gültigen Link mit http:// oder https:// eingeben.',
    'share-unavailable': 'Das geteilte Rezept ist nicht verfügbar.',
    'fetch-failed': 'Die Seite konnte nicht geladen werden.',
    'blocked-address': 'Dieser Link kann nicht importiert werden.',
    unsupported:
      'Auf dieser Seite wurde kein Rezept gefunden, das importiert werden kann.',
    'rate-limited':
      'Zu viele Importe in kurzer Zeit. Bitte versuche es später erneut.',
    unexpected: 'Das Rezept konnte nicht importiert werden.',
  }

export class RecipeImportError extends Error {
  constructor(readonly code: RecipeImportErrorCode) {
    super(recipeImportErrorMessages[code])
    this.name = 'RecipeImportError'
  }
}
