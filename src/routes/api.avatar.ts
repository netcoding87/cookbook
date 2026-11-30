import { createFileRoute } from '@tanstack/react-router'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { db } from '@/db'
import { userAvatar } from '@/db/schema'
import { getRecipeSession } from '@/lib/auth'

const maxBytes = 2 * 1024 * 1024
const maxDimension = 512
const cacheHeaders = { 'Cache-Control': 'no-store' }

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: cacheHeaders })
}

async function readBoundedBody(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  const chunks: Array<Uint8Array> = []
  let length = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > maxBytes) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks, length)
}

async function validatedImage(request: Request) {
  const contentType = request.headers.get('content-type')
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType ?? '')) {
    return { error: errorResponse('Nicht unterstütztes Bildformat.', 415) }
  }
  const length = request.headers.get('content-length')
  if (length && Number(length) > maxBytes) {
    return { error: errorResponse('Das Avatarbild ist zu groß.', 413) }
  }
  const body = await readBoundedBody(request)
  if (!body) return { error: errorResponse('Das Avatarbild ist zu groß.', 413) }

  try {
    const image = sharp(body, {
      failOn: 'error',
      limitInputPixels: maxDimension * maxDimension,
    })
    const metadata = await image.metadata()
    const expectedType =
      metadata.format === 'jpeg'
        ? 'image/jpeg'
        : metadata.format === 'png'
          ? 'image/png'
          : metadata.format === 'webp'
            ? 'image/webp'
            : null
    if (
      expectedType !== contentType ||
      !metadata.width ||
      !metadata.height ||
      metadata.width !== metadata.height ||
      metadata.width > maxDimension ||
      metadata.height > maxDimension ||
      (metadata.pages ?? 1) > 1
    ) {
      return { error: errorResponse('Ungültiges Avatarbild.', 400) }
    }
    const data = await image.rotate().png().toBuffer()
    if (data.length > maxBytes) {
      return { error: errorResponse('Das Avatarbild ist zu groß.', 413) }
    }
    return { data }
  } catch (error) {
    console.warn('Avatarbild konnte nicht verarbeitet werden:', error)
    return { error: errorResponse('Ungültiges Avatarbild.', 400) }
  }
}

export async function getAvatar({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return errorResponse('Authentifizierung erforderlich.', 401)
    const avatars = await db
      .select()
      .from(userAvatar)
      .where(eq(userAvatar.userId, session.user.id))
    const avatar = avatars.at(0)
    if (!avatar) return errorResponse('Kein Avatar vorhanden.', 404)
    return new Response(new Uint8Array(avatar.data), {
      headers: { ...cacheHeaders, 'Content-Type': avatar.contentType },
    })
  } catch (error) {
    console.error('Avatar konnte nicht geladen werden:', error)
    return errorResponse('Avatar konnte nicht geladen werden.', 500)
  }
}

export async function putAvatar({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return errorResponse('Authentifizierung erforderlich.', 401)
    const image = await validatedImage(request)
    if (image.error) return image.error
    await db
      .insert(userAvatar)
      .values({
        userId: session.user.id,
        data: image.data,
        contentType: 'image/png',
      })
      .onConflictDoUpdate({
        target: userAvatar.userId,
        set: { data: image.data, contentType: 'image/png' },
      })
    return new Response(null, { status: 204, headers: cacheHeaders })
  } catch (error) {
    console.error('Avatar konnte nicht gespeichert werden:', error)
    return errorResponse('Avatar konnte nicht gespeichert werden.', 500)
  }
}

export async function deleteAvatar({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return errorResponse('Authentifizierung erforderlich.', 401)
    await db.delete(userAvatar).where(eq(userAvatar.userId, session.user.id))
    return new Response(null, { status: 204, headers: cacheHeaders })
  } catch (error) {
    console.error('Avatar konnte nicht entfernt werden:', error)
    return errorResponse('Avatar konnte nicht entfernt werden.', 500)
  }
}

export const Route = createFileRoute('/api/avatar')({
  server: {
    handlers: { GET: getAvatar, PUT: putAvatar, DELETE: deleteAvatar },
  },
})
