import { createFileRoute } from '@tanstack/react-router'
import { Loading } from '@/components/Loading'
import { SignedInRecipeView } from '@/components/auth/SignedInRecipeView'

export const Route = createFileRoute('/_app/$id/')({
  component: RecipeViewPage,
  pendingComponent: () => <Loading label="Rezept wird geladen …" />,
})

function RecipeViewPage() {
  const { id } = Route.useParams()
  return <SignedInRecipeView recipeId={id} />
}
