import { createFileRoute } from '@tanstack/react-router'
import type {
  RecipeImportErrorCode,
  RecipeImportResult,
} from '@/lib/recipe-import/model'
import { getRecipeSession } from '@/lib/auth'
import { maxRecipeImageBytes } from '@/lib/recipe-image.server'
import {
  RecipeImportError,
  recipeImportErrorMessages,
  recipeImportErrorStatus,
} from '@/lib/recipe-import/model'
import { preparePhotoForRecognition } from '@/lib/recipe-import/photo.server'
import { recognizeRecipe } from '@/lib/recipe-import/recognition-client.server'
import { readRecognitionConfig } from '@/lib/recipe-import/recognition-config.server'
import { toRecognizedRecipeDraft } from '@/lib/recipe-import/recognition-mapper'
import { recipePhotoImportLimiter } from '@/lib/recipe-import/rate-limit.server'

/** Photo plus multipart framing. */
const maxRequestBytes = maxRecipeImageBytes + 64 * 1024
const noStore = { 'Cache-Control': 'no-store' }

function importError(code: RecipeImportErrorCode) {
  return Response.json(
    { error: recipeImportErrorMessages[code], code },
    { status: recipeImportErrorStatus[code], headers: noStore },
  )
}

async function readLimitedBody(request: Request) {
  if (!request.body) return null
  const reader = request.body.getReader()
  const chunks: Array<Uint8Array> = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxRequestBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

/** Reads the single `photo` field of a multipart request, or null. */
async function readPhoto(request: Request) {
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) return null
  const length = Number(request.headers.get('content-length'))
  if (length > maxRequestBytes) return null
  const body = await readLimitedBody(request)
  if (!body) return null
  try {
    const form = await new Response(body, {
      headers: { 'content-type': contentType },
    }).formData()
    const photo = form.get('photo')
    if (!(photo instanceof Blob) || form.getAll('photo').length !== 1)
      return null
    return Buffer.from(await photo.arrayBuffer())
  } catch {
    return null
  }
}

export async function postRecipePhotoImport({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401, headers: noStore },
    )
  }
  const config = readRecognitionConfig()
  if (!config) return importError('photo-import-disabled')
  if (
    !recipePhotoImportLimiter(config.dailyLimit).tryAcquire(session.user.id)
  ) {
    console.warn('Foto-Import abgelehnt: rate-limited')
    return importError('rate-limited')
  }

  try {
    const photo = await readPhoto(request)
    if (!photo) throw new RecipeImportError('invalid-image')
    const image = await preparePhotoForRecognition(photo)
    const recognized = await recognizeRecipe(config, [image], {
      signal: request.signal,
    })
    const result: RecipeImportResult = {
      recipe: toRecognizedRecipeDraft(recognized),
    }
    return Response.json(result, { headers: noStore })
  } catch (error) {
    if (request.signal.aborted) {
      // The client cancelled the import; nobody reads this response.
      console.info('Foto-Import abgebrochen')
      return new Response(null, { status: 499, headers: noStore })
    }
    const code = error instanceof RecipeImportError ? error.code : 'unexpected'
    // Diagnostics name the cause only; they never contain the photo,
    // recognized text, or credentials. The response carries only the code.
    const detail = error instanceof RecipeImportError ? error.detail : undefined
    const message = `Foto-Import fehlgeschlagen: ${code}${detail ? ` (${detail})` : ''}`
    if (code === 'unexpected') console.error(message)
    else console.warn(message)
    return importError(code)
  }
}

export const Route = createFileRoute('/api/recipe-photo-import')({
  server: { handlers: { POST: postRecipePhotoImport } },
})
