import { createFileRoute } from '@tanstack/react-router'
import { SignedInRecipeEditor } from '@/components/auth/SignedInRecipeEditor'
import { Loading } from '@/components/Loading'
import { getPhotoImportAvailability } from '@/lib/photo-import-availability'

export const Route = createFileRoute('/_app/new')({
  loader: () => getPhotoImportAvailability(),
  component: NewRecipePage,
  pendingComponent: () => <Loading label="Rezeptformular wird geladen …" />,
})

function NewRecipePage() {
  const { photoImportEnabled } = Route.useLoaderData()
  return <SignedInRecipeEditor photoImportEnabled={photoImportEnabled} />
}
