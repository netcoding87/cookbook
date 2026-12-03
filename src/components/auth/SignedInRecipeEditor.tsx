import { Loading } from './Loading'
import { useRecipeScope } from './useRecipeScope'
import { RecipeEditorPage } from '@/components/recipes/RecipeEditorPage'

export function SignedInRecipeEditor({ recipeId }: { recipeId?: string }) {
  const scope = useRecipeScope()

  if (!scope) return <Loading />
  return <RecipeEditorPage recipeId={recipeId} scope={scope} />
}
