import { useEffect, useState } from 'react'
import { useSignedIn } from './SignedInContext'
import type { RecipeScope } from '@/db/collections'
import { createRecipeScope } from '@/db/collections'

export function useRecipeScope() {
  const { sessionId } = useSignedIn()
  const [scope, setScope] = useState<RecipeScope | null>(null)

  useEffect(() => {
    const next = createRecipeScope(sessionId)
    setScope(next)
    return () => {
      void next.dispose()
    }
  }, [sessionId])

  return scope
}
