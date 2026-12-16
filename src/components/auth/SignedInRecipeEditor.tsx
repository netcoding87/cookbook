import { Loading } from './Loading'
import { useRecipeScopeContext } from './RecipeScopeContext'
import { RecipeEditorPage } from '@/components/recipes/RecipeEditorPage'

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
