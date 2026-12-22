import { createContext } from 'react'
import { discardChangesMessage } from '@/components/auth/UnsavedChangesContext'
import type { RefObject } from 'react'
import type { RecipeImageChange } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'

export type RecipeDraft = {
  recipe?: Recipe
  initial: Recipe
  draft: Recipe
  image: RecipeImageChange
  tag: string
  error: string
  conflict: boolean
  pending: boolean
  /** Values and image of the last import, to detect later manual edits. */
  imported?: Pick<RecipeDraft, 'draft' | 'image'>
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

/**
 * Whether an import may replace the draft without asking: it is unchanged,
 * or it still holds exactly the values and image of the last import.
 */
export function isRecipeDraftReplaceable(
  value: Pick<RecipeDraft, 'initial' | 'draft' | 'image' | 'tag' | 'imported'>,
) {
  if (!isRecipeDraftDirty(value)) return true
  const { draft, image, tag, imported } = value
  return (
    imported !== undefined &&
    tag.trim() === '' &&
    image === imported.image &&
    JSON.stringify(draft) === JSON.stringify(imported.draft)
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
