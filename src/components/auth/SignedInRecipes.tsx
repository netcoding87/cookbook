import { getRouteApi } from '@tanstack/react-router'
import { Loading } from './Loading'
import { useRecipeScope } from './useRecipeScope'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'
import { RecipesPage } from '@/components/recipes/RecipesPage'

const overviewRoute = getRouteApi('/_app/')

export function SignedInRecipes() {
  const scope = useRecipeScope()
  const search = overviewRoute.useSearch()
  const navigate = overviewRoute.useNavigate()

  if (!scope) return <Loading />
  return (
    <RecipesPage
      onSearchChange={(next: RecipeOverviewSearch) => {
        void navigate({ search: next })
      }}
      scope={scope}
      search={search}
    />
  )
}
