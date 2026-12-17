import { createFileRoute } from '@tanstack/react-router'
import { getRecipeSession } from '@/lib/auth'
import { recognitionModelInfo } from '@/lib/recipe-import/recognition-config.server'

const noStore = { 'Cache-Control': 'no-store' }

/** Runtime information for the About page, for signed-in users only. */
export async function getAboutRuntimeInfo({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401, headers: noStore },
    )
  }
  return Response.json(recognitionModelInfo(), { headers: noStore })
}

export const Route = createFileRoute('/api/about')({
  server: { handlers: { GET: getAboutRuntimeInfo } },
})
