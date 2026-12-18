import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { RecipeDraft } from '@/components/recipes/RecipeDraftContext'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'
import { RecipeDraftContext } from '@/components/recipes/RecipeDraftContext'
import { RecipeFeedbackContext } from '@/components/recipes/RecipeFeedbackContext'
import { RecipeOverviewSearchContext } from '@/components/recipes/RecipeOverviewSearchContext'
import { Toaster, toaster } from '@/components/ui/toaster'

export type RenderPageOptions = {
  /** Path the memory router starts at. */
  path?: string
  /** Initial feedback message of the signed-in session. */
  feedback?: string
  /** Draft memory of the signed-in session. */
  draft?: RecipeDraft | null
  /** Overview selections remembered for the session. */
  overviewSearch?: RecipeOverviewSearch
}

function FeedbackProvider({
  children,
  initial,
}: {
  children: ReactNode
  initial: string
}) {
  const [message, setMessage] = useState(initial)
  return (
    <RecipeFeedbackContext.Provider value={{ message, setMessage }}>
      {children}
    </RecipeFeedbackContext.Provider>
  )
}

/**
 * Renders a signed-in page with Chakra, the session contexts the recipe
 * pages expect, and a real TanStack router on an in-memory history, so
 * links, navigation and blockers behave as in the app. Navigation leaves
 * the rendered page in place; assert on `router.state.location`. Toasts
 * render as in the app; toasts of earlier tests are removed first.
 */
export async function renderPage(
  ui: ReactElement,
  options: RenderPageOptions = {},
) {
  const draft = { current: options.draft ?? null }
  const overviewSearch = { current: options.overviewSearch ?? {} }
  const rootRoute = createRootRoute({ component: () => ui })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [options.path ?? '/'] }),
    routeTree: rootRoute,
  })
  const user = userEvent.setup()
  toaster.remove()
  const result = render(
    <ChakraProvider value={defaultSystem}>
      <RecipeDraftContext.Provider value={draft}>
        <RecipeOverviewSearchContext.Provider value={overviewSearch}>
          <FeedbackProvider initial={options.feedback ?? ''}>
            <RouterProvider router={router} />
          </FeedbackProvider>
        </RecipeOverviewSearchContext.Provider>
      </RecipeDraftContext.Provider>
      <Toaster />
    </ChakraProvider>,
  )
  await act(() => router.load())
  return { ...result, draft, overviewSearch, router, user }
}
