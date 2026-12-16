import { getRouteApi } from '@tanstack/react-router'
import { Loading } from './Loading'
import { useRecipeScopeContext } from './RecipeScopeContext'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'
import { RecipesPage } from '@/components/recipes/RecipesPage'

const overviewRoute = getRouteApi('/_app/')

export function SignedInRecipes() {
  const scope = useRecipeScopeContext()
  const search = overviewRoute.useSearch()
  const navigate = overviewRoute.useNavigate()

  if (!scope) return <Loading />
  return (
    <RecipesPage
      onSearchChange={(next: RecipeOverviewSearch, options) => {
        void navigate({ replace: options?.replace, search: next })
      }}
      scope={scope}
      search={search}
    />
  )
}
