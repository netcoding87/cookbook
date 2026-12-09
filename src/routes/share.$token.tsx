import { createFileRoute } from '@tanstack/react-router'
import { SharedRecipePage } from '@/components/recipes/SharedRecipePage'
import { getSharedRecipeMetadata } from '@/lib/shared-recipe-metadata'

type SharedRecipeMetadata = Awaited<ReturnType<typeof getSharedRecipeMetadata>>

export function getSharedRecipeHead(loaderData?: SharedRecipeMetadata) {
  const title =
    loaderData?.status === 'available'
      ? `Cookbook - ${loaderData.recipeName}`
      : 'Cookbook'
  return {
    meta: [{ title }, { property: 'og:title', content: title }],
  }
}

export const Route = createFileRoute('/share/$token')({
  loader: ({ params }) => getSharedRecipeMetadata({ data: params.token }),
  head: ({ loaderData }) => getSharedRecipeHead(loaderData),
  component: SharedRecipeRoute,
})

function SharedRecipeRoute() {
  const { token } = Route.useParams()
  const metadata = Route.useLoaderData()
  return (
    <SharedRecipePage
      metadataError={metadata.status === 'error'}
      token={token}
    />
  )
}
