import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { Provider } from '@/components/ui/provider'

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Provider>{children}</Provider>
        <Scripts />
      </body>
    </html>
  )
}

export const Route = createRootRoute({
  head: () => ({
    links: [{ rel: 'icon', href: '/cookbook.svg', type: 'image/svg+xml' }],
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Cookbook' },
    ],
  }),
  shellComponent: RootDocument,
})
