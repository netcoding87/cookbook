import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import type { RecipeImportErrorCode } from '@/lib/recipe-import/model'
import { getRecipeSession } from '@/lib/auth'
import { importRecipeFromLink } from '@/lib/recipe-import/import.server'
import {
  RecipeImportError,
  recipeImportErrorMessages,
} from '@/lib/recipe-import/model'
import { recipeImportRateLimiter } from '@/lib/recipe-import/rate-limit.server'

const maxRequestBytes = 8 * 1024
const importRequestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
})
const noStore = { 'Cache-Control': 'no-store' }

const errorStatus: Record<RecipeImportErrorCode, number> = {
  'invalid-url': 400,
  'share-unavailable': 404,
  'fetch-failed': 502,
  'blocked-address': 400,
  unsupported: 422,
  'rate-limited': 429,
  unexpected: 500,
}

function importError(code: RecipeImportErrorCode) {
  return Response.json(
    { error: recipeImportErrorMessages[code], code },
    { status: errorStatus[code], headers: noStore },
  )
}

async function readImportUrl(request: Request) {
  const length = Number(request.headers.get('content-length'))
  if (length > maxRequestBytes) return null
  const text = await request.text()
  if (text.length > maxRequestBytes) return null
  try {
    const parsed = importRequestSchema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data.url : null
  } catch {
    return null
  }
}

export async function postRecipeImport({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401, headers: noStore },
    )
  }
  if (!recipeImportRateLimiter.tryAcquire(session.user.id)) {
    console.warn('Rezeptimport abgelehnt: rate-limited')
    return importError('rate-limited')
  }

  try {
    const url = await readImportUrl(request)
    if (!url) throw new RecipeImportError('invalid-url')
    const result = await importRecipeFromLink(url)
    return Response.json(result, { headers: noStore })
  } catch (error) {
    const code = error instanceof RecipeImportError ? error.code : 'unexpected'
    // Never log the link, a share token, or error details that may contain them.
    if (code === 'unexpected')
      console.error('Rezeptimport fehlgeschlagen: unexpected')
    else console.warn(`Rezeptimport fehlgeschlagen: ${code}`)
    return importError(code)
  }
}

export const Route = createFileRoute('/api/recipe-import')({
  server: { handlers: { POST: postRecipeImport } },
})
