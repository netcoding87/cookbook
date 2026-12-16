import { Loading } from './Loading'
import { useRecipeScope } from './useRecipeScope'
import { RecipeEditorPage } from '@/components/recipes/RecipeEditorPage'

export function SignedInRecipeEditor({
  photoImportEnabled = false,
  recipeId,
}: {
  photoImportEnabled?: boolean
  recipeId?: string
}) {
  const scope = useRecipeScope()

  if (!scope) return <Loading />
  return (
    <RecipeEditorPage
      photoImportEnabled={photoImportEnabled}
      recipeId={recipeId}
      scope={scope}
    />
  )
}
