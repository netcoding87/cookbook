import { ELECTRIC_PROTOCOL_QUERY_PARAMS } from '@electric-sql/client'
import { createFileRoute } from '@tanstack/react-router'
import { getRecipeSession } from '@/lib/auth'

export async function proxyRecipes({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (!process.env.ELECTRIC_URL) {
    console.error('ELECTRIC_URL is required')
    return Response.json(
      { error: 'Rezept-Synchronisierung nicht verfügbar.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  const incoming = new URL(request.url)
  const upstream = new URL('/v1/shape', process.env.ELECTRIC_URL)
  incoming.searchParams.forEach((value, key) => {
    if (key !== 'where' && ELECTRIC_PROTOCOL_QUERY_PARAMS.includes(key)) {
      upstream.searchParams.set(key, value)
    }
  })
  upstream.searchParams.set('table', 'recipes')
  upstream.searchParams.set(
    'where',
    `user_id='${session.user.id.replaceAll("'", "''")}'`,
  )
  let response: Response
  try {
    response = await fetch(upstream, { signal: request.signal })
  } catch (error) {
    if (request.signal.aborted) {
      return new Response(null, {
        status: 499,
        statusText: 'Client Closed Request',
        headers: { 'Cache-Control': 'no-store' },
      })
    }
    console.error('Electric-Anfrage fehlgeschlagen:', error)
    return Response.json(
      { error: 'Rezept-Synchronisierung nicht verfügbar.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  const headers = new Headers(response.headers)
  headers.delete('content-encoding')
  headers.delete('content-length')
  headers.delete('cdn-cache-control')
  headers.delete('surrogate-control')
  headers.delete('vercel-cdn-cache-control')
  headers.set('Cache-Control', 'no-store')
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  })
}

export const Route = createFileRoute('/api/electric/recipes')({
  server: { handlers: { GET: proxyRecipes } },
})
