import { ELECTRIC_PROTOCOL_QUERY_PARAMS } from '@electric-sql/client'
import { createFileRoute } from '@tanstack/react-router'
import { getAuthenticatedSession } from '@/lib/auth'

export async function proxyRecipes({ request }: { request: Request }) {
  const session = await getAuthenticatedSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401 },
    )
  }

  if (!process.env.ELECTRIC_URL) {
    throw new Error('ELECTRIC_URL is required')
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
  const response = await fetch(upstream, { signal: request.signal })
  const headers = new Headers(response.headers)
  headers.delete('content-encoding')
  headers.delete('content-length')
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  })
}

export const Route = createFileRoute('/api/electric/recipes')({
  server: { handlers: { GET: proxyRecipes } },
})
