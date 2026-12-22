// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Loading } from '@/components/Loading'
import { routerNavigationOptions } from './router-navigation'
import type { ComponentType } from 'react'

afterEach(cleanup)

/**
 * Renders a router with the application's navigation options, starting on a
 * previous page, and navigates to a page whose component loads lazily.
 */
async function navigateToLazyPage(load: () => Promise<ComponentType>) {
  const pendingRenders: Array<number> = []
  const rootRoute = createRootRoute({ component: Outlet })
  const previousRoute = createRoute({
    component: () => <p>Vorherige Seite</p>,
    getParentRoute: () => rootRoute,
    path: '/',
  })
  const nextRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/next',
    pendingComponent: () => {
      pendingRenders.push(Date.now())
      return <Loading label="Seite wird geladen …" />
    },
  }).lazy(() =>
    load().then((component) => ({ options: { component } }) as never),
  )
  const router = createRouter({
    ...routerNavigationOptions,
    history: createMemoryHistory({ initialEntries: ['/'] }),
    routeTree: rootRoute.addChildren([previousRoute, nextRoute]),
  })
  render(
    <ChakraProvider value={defaultSystem}>
      <RouterProvider router={router} />
    </ChakraProvider>,
  )
  await screen.findByText('Vorherige Seite')
  act(() => {
    // The history API avoids the application's registered route types.
    router.history.push('/next')
  })
  return { pendingRenders, router }
}

describe('router navigation options', () => {
  it('shows a pending page soon and preloads routes on intent', () => {
    expect(routerNavigationOptions).toEqual({
      defaultPendingMs: 200,
      defaultPreload: 'intent',
    })
  })

  it('replaces the previous page with the pending page while the next page loads', async () => {
    const { router } = await navigateToLazyPage(() => new Promise(() => {}))

    // Well below the library's default delay of one second.
    expect(
      await screen.findByRole('status', {}, { timeout: 600 }),
    ).toHaveTextContent('Seite wird geladen …')
    expect(screen.queryByText('Vorherige Seite')).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/next')
  })

  it('shows the next page without a pending page when it loads quickly', async () => {
    const { pendingRenders } = await navigateToLazyPage(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve(() => <p>Nächste Seite</p>), 20),
        ),
    )

    expect(await screen.findByText('Nächste Seite')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('status')).not.toBeInTheDocument(),
    )
    expect(pendingRenders).toEqual([])
  })
})
