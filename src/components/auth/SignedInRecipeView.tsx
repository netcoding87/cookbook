import { Loading } from '@/components/Loading'
import { RecipeViewPage } from '@/components/recipes/RecipeViewPage'
import { useRecipeScopeContext } from './RecipeScopeContext'

export function SignedInRecipeView({ recipeId }: { recipeId: string }) {
  const scope = useRecipeScopeContext()

  if (!scope) return <Loading />
  return <RecipeViewPage recipeId={recipeId} scope={scope} />
}
