// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { HttpResponse, delay, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipeScopeProvider } from './RecipeScopeContext'
import { SignedInContext } from './SignedInContext'
import { SignedInRecipes } from './SignedInRecipes'
import type { SignedInState } from './SignedInContext'
import { RecipeDraftContext } from '@/components/recipes/RecipeDraftContext'
import { RecipeFeedbackContext } from '@/components/recipes/RecipeFeedbackContext'
import { RecipeOverviewSearchContext } from '@/components/recipes/RecipeOverviewSearchContext'
import * as collections from '@/db/collections'
import { server } from '@/test/msw/server'

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react')
  return {
    Link: ({
      children,
      to,
      ...props
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) =>
      React.createElement('a', { href: to, ...props }, children),
    getRouteApi: () => ({
      useNavigate: () => vi.fn(),
      useSearch: () => ({}),
    }),
  }
})

const recipeId = '98bfbf4a-5d4a-4771-8dce-e68f949c688f'

function serveElectric() {
  const requests: Array<URL> = []
  let answered = false
  server.use(
    http.get('*/api/electric/recipes', ({ request }) => {
      requests.push(new URL(request.url))
      if (answered) {
        // The live request stays open until the scope is disposed.
        return delay('infinite')
      }
      answered = true
      return HttpResponse.json(
        [
          {
            key: `"recipes"/"${recipeId}"`,
            value: { id: recipeId, name: 'Linsensuppe', revision: '1' },
            headers: { operation: 'insert' },
          },
          { headers: { control: 'up-to-date' } },
        ],
        {
          headers: {
            'electric-handle': 'test-handle',
            'electric-offset': '0_0',
            'electric-schema': JSON.stringify({
              id: { type: 'uuid' },
              name: { type: 'text' },
              revision: { type: 'int4' },
            }),
            'electric-up-to-date': 'true',
          },
        },
      )
    }),
  )
  return requests
}

function App({ page }: { page: 'overview' | 'recipe' }) {
  return (
    <ChakraProvider value={defaultSystem}>
      <SignedInContext.Provider
        value={{ sessionId: 'session-a' } as SignedInState}
      >
        <RecipeDraftContext.Provider value={{ current: null }}>
          <RecipeOverviewSearchContext.Provider value={{ current: {} }}>
            <RecipeFeedbackContext.Provider
              value={{ message: '', setMessage: vi.fn() }}
            >
              <RecipeScopeProvider sessionId="session-a">
                {page === 'overview' ? (
                  <SignedInRecipes />
                ) : (
                  <div>Recipe page</div>
                )}
              </RecipeScopeProvider>
            </RecipeFeedbackContext.Provider>
          </RecipeOverviewSearchContext.Provider>
        </RecipeDraftContext.Provider>
      </SignedInContext.Provider>
    </ChakraProvider>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('SignedInRecipes', () => {
  it('shows synchronized recipes immediately when returning to the overview', async () => {
    const requests = serveElectric()
    const createScope = vi.spyOn(collections, 'createRecipeScope')
    const app = render(<App page="overview" />)

    expect(await screen.findByText('Linsensuppe')).toBeVisible()

    app.rerender(<App page="recipe" />)
    expect(screen.getByText('Recipe page')).toBeVisible()

    app.rerender(<App page="overview" />)
    expect(screen.getByText('Linsensuppe')).toBeVisible()
    expect(
      screen.queryByText('Rezepte werden geladen …'),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    expect(createScope).toHaveBeenCalledOnce()
    const initialRequests = requests.filter(
      (url) => url.searchParams.get('offset') === '-1',
    )
    expect(initialRequests).toHaveLength(1)
  })
})
