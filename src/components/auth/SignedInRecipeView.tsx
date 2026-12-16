import { Loading } from './Loading'
import { useRecipeScopeContext } from './RecipeScopeContext'
import { RecipeViewPage } from '@/components/recipes/RecipeViewPage'

export function SignedInRecipeView({ recipeId }: { recipeId: string }) {
  const scope = useRecipeScopeContext()

  if (!scope) return <Loading />
  return <RecipeViewPage recipeId={recipeId} scope={scope} />
}
