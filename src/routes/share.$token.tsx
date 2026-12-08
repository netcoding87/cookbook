import { createFileRoute } from '@tanstack/react-router'
import { SharedRecipePage } from '@/components/recipes/SharedRecipePage'

export const Route = createFileRoute('/share/$token')({
  component: SharedRecipeRoute,
  ssr: false,
})

function SharedRecipeRoute() {
  const { token } = Route.useParams()
  return <SharedRecipePage token={token} />
}
