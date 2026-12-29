import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecipeDraftContext } from '@/components/recipes/RecipeDraftContext'
import { RecipeOverviewSearchContext } from '@/components/recipes/RecipeOverviewSearchContext'
import { Toaster, toaster } from '@/components/ui/toaster'
import type { ReactElement } from 'react'
import type { RecipeDraft } from '@/components/recipes/RecipeDraftContext'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'

export type RenderPageOptions = {
  /** Path the memory router starts at. */
  path?: string
  /** Draft memory of the signed-in session. */
  draft?: RecipeDraft | null
  /** Overview selections remembered for the session. */
  overviewSearch?: RecipeOverviewSearch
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
          <RouterProvider router={router} />
        </RecipeOverviewSearchContext.Provider>
      </RecipeDraftContext.Provider>
      <Toaster />
    </ChakraProvider>,
  )
  await act(() => router.load())
  return { ...result, draft, overviewSearch, router, user }
}

/**
 * Finds a toast by its text once the shared toaster has faded it in: the
 * toaster shows a new toast one animation frame after rendering it.
 */
export async function findToast(text: string | RegExp) {
  const toast = await screen.findByText(text)
  await waitFor(() => {
    if (
      getComputedStyle(
        toast.closest('[data-scope="toast"][data-part="root"]') ?? toast,
      ).opacity === '0'
    )
      throw new Error(`The toast "${toast.textContent}" is still hidden.`)
  })
  return toast
}

/** Returns the toasts currently rendered by the shared toaster. */
export function queryToasts() {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-scope="toast"][data-part="root"]',
    ),
  )
}
