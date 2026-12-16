import { createFileRoute } from '@tanstack/react-router'
import { Loading } from '@/components/Loading'
import { SignedInRecipeEditor } from '@/components/auth/SignedInRecipeEditor'

export const Route = createFileRoute('/_app/$id/edit')({
  component: EditRecipePage,
  pendingComponent: () => <Loading label="Rezept wird geladen …" />,
})

function EditRecipePage() {
  const { id } = Route.useParams()
  return <SignedInRecipeEditor recipeId={id} />
}
