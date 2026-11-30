import { createFileRoute } from '@tanstack/react-router'
import { SignedInRecipes } from '@/components/auth/SignedInRecipes'
import { Loading } from '@/components/auth/Loading'

export const Route = createFileRoute('/_app/')({
  component: SignedInRecipes,
  pendingComponent: Loading,
})
