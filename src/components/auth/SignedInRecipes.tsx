import { useEffect, useState } from 'react'
import { Loading } from './Loading'
import { useSignedIn } from './SignedInContext'
import type { RecipeScope } from '@/db/collections'
import { RecipesPage } from '@/components/recipes/RecipesPage'
import { createRecipeScope } from '@/db/collections'

export function SignedInRecipes() {
  const { sessionId } = useSignedIn()
  const [scope, setScope] = useState<RecipeScope | null>(null)

  useEffect(() => {
    const next = createRecipeScope(sessionId)
    setScope(next)
    return () => {
      void next.dispose()
    }
  }, [sessionId])

  if (!scope) return <Loading />
  return <RecipesPage scope={scope} />
}
