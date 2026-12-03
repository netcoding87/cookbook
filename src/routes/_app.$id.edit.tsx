import { createFileRoute } from '@tanstack/react-router'
import { SignedInRecipeEditor } from '@/components/auth/SignedInRecipeEditor'

export const Route = createFileRoute('/_app/$id/edit')({
  component: EditRecipePage,
})

function EditRecipePage() {
  const { id } = Route.useParams()
  return <SignedInRecipeEditor recipeId={id} />
}
