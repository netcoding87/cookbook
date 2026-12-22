import { Loading } from '@/components/Loading'
import { RecipeEditorPage } from '@/components/recipes/RecipeEditorPage'
import { useRecipeScopeContext } from './RecipeScopeContext'

export function SignedInRecipeEditor({
  photoImportEnabled = false,
  recipeId,
}: {
  photoImportEnabled?: boolean
  recipeId?: string
}) {
  const scope = useRecipeScopeContext()

  if (!scope) return <Loading />
  return (
    <RecipeEditorPage
      photoImportEnabled={photoImportEnabled}
      recipeId={recipeId}
      scope={scope}
    />
  )
}
