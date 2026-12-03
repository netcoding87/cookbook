import { Loading } from './Loading'
import { useRecipeScope } from './useRecipeScope'
import { RecipesPage } from '@/components/recipes/RecipesPage'

export function SignedInRecipes() {
  const scope = useRecipeScope()

  if (!scope) return <Loading />
  return <RecipesPage scope={scope} />
}
