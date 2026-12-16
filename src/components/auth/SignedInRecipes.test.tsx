// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipeScopeProvider } from './RecipeScopeContext'
import { SignedInContext } from './SignedInContext'
import { SignedInRecipes } from './SignedInRecipes'
import type { SignedInState } from './SignedInContext'
import { RecipeDraftContext } from '@/components/recipes/RecipeDraftContext'
import { RecipeFeedbackContext } from '@/components/recipes/RecipeFeedbackContext'
import { RecipeOverviewSearchContext } from '@/components/recipes/RecipeOverviewSearchContext'
import * as collections from '@/db/collections'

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

function stubElectric() {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            key: `"recipes"/"${recipeId}"`,
            value: { id: recipeId, name: 'Linsensuppe', revision: '1' },
            headers: { operation: 'insert' },
          },
          { headers: { control: 'up-to-date' } },
        ]),
        {
          headers: {
            'content-type': 'application/json',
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
      ),
    )
    .mockImplementation(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          // The live request stays open until the scope is disposed.
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        }),
    )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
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
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('SignedInRecipes', () => {
  it('shows synchronized recipes immediately when returning to the overview', async () => {
    const fetchMock = stubElectric()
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
    const initialRequests = fetchMock.mock.calls.filter(
      ([input]) =>
        new URL(input.toString()).searchParams.get('offset') === '-1',
    )
    expect(initialRequests).toHaveLength(1)
  })
})
