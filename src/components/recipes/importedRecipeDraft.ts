import { discardChangesMessage } from '@/components/auth/UnsavedChangesContext'
import { isRecipeDraftReplaceable } from './RecipeDraftContext'
import { initialRecipe } from './RecipeForm'
import type { RefObject } from 'react'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeImageChange } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import type {
  RecipeImportImage,
  RecipeImportResult,
} from '@/lib/recipe-import/model'

const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
}

/** Converts an imported base64 image into a file for the recipe form. */
export function importedImageFile({ contentType, data }: RecipeImportImage) {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index)
  }
  const extension = imageExtensions[contentType] ?? 'img'
  return new File([bytes], `rezeptbild.${extension}`, { type: contentType })
}

/** Builds an unsaved new-recipe draft prefilled with imported values. */
export function createImportedRecipeDraft(
  result: RecipeImportResult,
): RecipeDraft {
  const initial = initialRecipe()
  const draft: Recipe = { ...initial, ...result.recipe, id: initial.id }
  const image: RecipeImageChange = result.image
    ? { action: 'replace', file: importedImageFile(result.image) }
    : { action: 'keep' }
  return {
    initial,
    draft,
    image,
    imported: { draft, image },
    tag: '',
    error: result.imageFailed
      ? 'Das Rezeptbild konnte nicht übernommen werden.'
      : '',
    conflict: false,
    pending: false,
  }
}

/**
 * Stores an imported draft for the recipe form. A draft that was edited since
 * it was created or last imported is only replaced after confirmation;
 * returns false when the user declines.
 */
export function storeImportedRecipeDraft(
  cache: RefObject<RecipeDraft | null>,
  result: RecipeImportResult,
  confirm: (message: string) => boolean = (message) => window.confirm(message),
) {
  const existing = cache.current
  if (
    existing &&
    !isRecipeDraftReplaceable(existing) &&
    !confirm(discardChangesMessage)
  )
    return false
  cache.current = createImportedRecipeDraft(result)
  return true
}
