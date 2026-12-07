import { Loading } from './Loading'
import { useRecipeScope } from './useRecipeScope'
import { RecipeViewPage } from '@/components/recipes/RecipeViewPage'

export function SignedInRecipeView({ recipeId }: { recipeId: string }) {
  const scope = useRecipeScope()

  if (!scope) return <Loading />
  return <RecipeViewPage recipeId={recipeId} scope={scope} />
}
