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
  'invalid-image',
  'no-recipe',
  'recognition-unavailable',
  'photo-import-disabled',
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
    'invalid-image':
      'Dieses Foto kann nicht verwendet werden. Bitte wähle ein anderes Foto.',
    'no-recipe': 'Auf dem Foto wurde kein Rezept erkannt.',
    'recognition-unavailable':
      'Die Rezepterkennung ist gerade nicht verfügbar. Bitte versuche es später erneut.',
    'photo-import-disabled': 'Der Foto-Import ist nicht eingerichtet.',
    unexpected: 'Das Rezept konnte nicht importiert werden.',
  }

/** HTTP status of each import error response. */
export const recipeImportErrorStatus: Record<RecipeImportErrorCode, number> = {
  'invalid-url': 400,
  'share-unavailable': 404,
  'fetch-failed': 502,
  'blocked-address': 400,
  unsupported: 422,
  'rate-limited': 429,
  'invalid-image': 400,
  'no-recipe': 422,
  'recognition-unavailable': 502,
  'photo-import-disabled': 404,
  unexpected: 500,
}

export class RecipeImportError extends Error {
  /**
   * @param detail Server-only diagnostic for logs, such as an HTTP status of
   * the recognition service. Never sent to the browser and never containing
   * imported content, photos, links, or credentials.
   */
  constructor(
    readonly code: RecipeImportErrorCode,
    readonly detail?: string,
  ) {
    super(recipeImportErrorMessages[code])
    this.name = 'RecipeImportError'
  }
}
