import { createContext, useContext } from 'react'
import type { RefObject } from 'react'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'

/**
 * Remembers the last applied overview selections of the current signed-in
 * session in this tab, so navigation back to the overview can restore them.
 */
export const RecipeOverviewSearchContext =
  createContext<RefObject<RecipeOverviewSearch> | null>(null)

export function useRecipeOverviewSearchMemory() {
  const memory = useContext(RecipeOverviewSearchContext)
  if (!memory) throw new Error('Recipe overview search memory is unavailable')
  return memory
}
