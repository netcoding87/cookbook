import { createContext } from 'react'
import type { RefObject } from 'react'
import type { RecipeImageChange } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import { discardChangesMessage } from '@/components/auth/UnsavedChangesContext'

export type RecipeDraft = {
  recipe?: Recipe
  initial: Recipe
  draft: Recipe
  image: RecipeImageChange
  tag: string
  error: string
  conflict: boolean
  pending: boolean
}

export function isRecipeDraftDirty({
  initial,
  draft,
  image,
  tag,
}: Pick<RecipeDraft, 'initial' | 'draft' | 'image' | 'tag'>) {
  return (
    JSON.stringify(draft) !== JSON.stringify(initial) ||
    image.action !== 'keep' ||
    tag.trim() !== ''
  )
}

export const RecipeDraftContext =
  createContext<RefObject<RecipeDraft | null> | null>(null)

const trackedDrafts = new Set<RefObject<RecipeDraft | null>>()

/** Registers a draft holder so recovery actions can warn before discarding it. */
export function trackRecipeDraft(draft: RefObject<RecipeDraft | null>) {
  trackedDrafts.add(draft)
  return () => {
    trackedDrafts.delete(draft)
  }
}

export function hasDirtyRecipeDraft() {
  return [...trackedDrafts].some(
    (draft) => draft.current !== null && isRecipeDraftDirty(draft.current),
  )
}

/** Asks for confirmation before a recovery action discards an unsaved draft. */
export function confirmDiscardRecipeDraft() {
  return !hasDirtyRecipeDraft() || window.confirm(discardChangesMessage)
}
