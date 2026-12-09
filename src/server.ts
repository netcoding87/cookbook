import {
  createServerEntry,
  createStartHandler,
  defaultStreamHandler,
} from '@tanstack/react-start/server'
import { sharedRecipeHeaders } from '@/lib/shared-recipe-headers'

const handleRequest = createStartHandler(defaultStreamHandler)

function protectSharedResponse(response: Response) {
  const headers = new Headers(response.headers)
  headers.delete('cdn-cache-control')
  headers.delete('surrogate-control')
  headers.delete('vercel-cdn-cache-control')
  for (const [name, value] of Object.entries(sharedRecipeHeaders))
    headers.set(name, value)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export default createServerEntry({
  async fetch(request, options) {
    const path = new URL(request.url).pathname
    const isShared =
      path.startsWith('/share/') ||
      path === '/api/shared-recipe' ||
      path === '/api/shared-recipe-image'
    try {
      const response = await handleRequest(request, options)
      return isShared ? protectSharedResponse(response) : response
    } catch (error) {
      if (request.signal.aborted && error === request.signal.reason) {
        const response = new Response(null, {
          status: 499,
          statusText: 'Client Closed Request',
          headers: { 'Cache-Control': 'no-store' },
        })
        return isShared ? protectSharedResponse(response) : response
      }
      if (isShared) {
        console.error('Geteiltes Rezept konnte nicht verarbeitet werden.')
        return protectSharedResponse(
          new Response('Das geteilte Rezept konnte nicht geladen werden.', {
            status: 500,
          }),
        )
      }
      throw error
    }
  },
})
