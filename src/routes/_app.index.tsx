import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { SignedInRecipes } from '@/components/auth/SignedInRecipes'
import { Loading } from '@/components/auth/Loading'
import {
  recipeOverviewSearchDefaults,
  validateRecipeOverviewSearch,
} from '@/lib/recipe-overview-search'

export const Route = createFileRoute('/_app/')({
  component: SignedInRecipes,
  pendingComponent: Loading,
  search: {
    middlewares: [stripSearchParams(recipeOverviewSearchDefaults)],
  },
  validateSearch: validateRecipeOverviewSearch,
})
