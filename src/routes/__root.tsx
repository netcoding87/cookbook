import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import { Provider } from '@/components/ui/provider'
import { Toaster } from '@/components/ui/toaster'
import { ShellErrorBoundary } from '@/components/ShellErrorBoundary'

function usePwaServiceWorker() {
  useEffect(() => {
    // Register only in production builds; dev and tests run without a
    // service worker.
    if (!import.meta.env.PROD) return
    import('virtual:pwa-register')
      .then(({ registerSW }) => registerSW({ immediate: true }))
      .catch(() => undefined)
  }, [])
}

function RootDocument({ children }: { children: React.ReactNode }) {
  usePwaServiceWorker()
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ShellErrorBoundary>
          <Provider>
            {children}
            <Toaster />
          </Provider>
        </ShellErrorBoundary>
        <Scripts />
      </body>
    </html>
  )
}

export const Route = createRootRoute({
  head: () => ({
    links: [
      { rel: 'icon', href: '/cookbook.svg', type: 'image/svg+xml' },
      {
        rel: 'apple-touch-icon',
        href: '/apple-touch-icon-180x180.png',
        sizes: '180x180',
      },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#ca6041' },
      { title: 'Cookbook' },
    ],
  }),
  shellComponent: RootDocument,
})
