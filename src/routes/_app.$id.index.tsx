import { createFileRoute } from '@tanstack/react-router'
import { SignedInRecipeView } from '@/components/auth/SignedInRecipeView'

export const Route = createFileRoute('/_app/$id/')({
  component: RecipeViewPage,
})

function RecipeViewPage() {
  const { id } = Route.useParams()
  return <SignedInRecipeView recipeId={id} />
}
