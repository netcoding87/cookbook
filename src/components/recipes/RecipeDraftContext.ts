import { createContext } from 'react'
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
