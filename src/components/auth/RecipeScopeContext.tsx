import { createContext, useContext, useEffect, useState } from 'react'
import { createRecipeScope } from '@/db/collections'
import type { RecipeScope } from '@/db/collections'

type ScopeState = { scope: RecipeScope | null }

const RecipeScopeContext = createContext<ScopeState | null>(null)

/**
 * Owns the recipe scope of one verified session and shares it with every
 * signed-in route, so navigating between them keeps synchronized recipes.
 */
export function RecipeScopeProvider({
  children,
  sessionId,
}: {
  children: React.ReactNode
  sessionId: string
}) {
  const [current, setCurrent] = useState<{
    scope: RecipeScope
    sessionId: string
  } | null>(null)

  useEffect(() => {
    const scope = createRecipeScope(sessionId)
    setCurrent({ scope, sessionId })
    return () => {
      void scope.dispose()
    }
  }, [sessionId])

  // A scope of a previous session is never exposed, not even for the render
  // between a session change and the effect that replaces it.
  const scope = current?.sessionId === sessionId ? current.scope : null
  return (
    <RecipeScopeContext.Provider value={{ scope }}>
      {children}
    </RecipeScopeContext.Provider>
  )
}

/** Returns the session's recipe scope, or null until it has been created. */
export function useRecipeScopeContext() {
  const context = useContext(RecipeScopeContext)
  if (!context) throw new Error('Recipe scope context is unavailable')
  return context.scope
}
