import { createFileRoute } from '@tanstack/react-router'
import { SignedInRecipeEditor } from '@/components/auth/SignedInRecipeEditor'

export const Route = createFileRoute('/_app/new')({
  component: NewRecipePage,
})

function NewRecipePage() {
  return <SignedInRecipeEditor />
}
