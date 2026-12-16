import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
import { routerNavigationOptions } from '@/lib/router-navigation'
import {
  RouterErrorFallback,
  RouterNotFound,
} from '@/components/RouterFallbacks'

export function getRouter() {
  return createRouter({
    ...routerNavigationOptions,
    routeTree,
    scrollRestoration: true,
    defaultErrorComponent: RouterErrorFallback,
    defaultNotFoundComponent: RouterNotFound,
    defaultOnCatch: (error) => {
      // Log safely instead of rendering error details to the user.
      console.error('Unerwarteter Fehler beim Darstellen der Seite:', error)
    },
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
  interface HistoryState {
    /** Share token passed to `/new` for an import, kept out of the URL. */
    importShareToken?: string
  }
}
