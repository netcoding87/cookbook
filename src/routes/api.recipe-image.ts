import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { recipeImage, recipes } from '@/db/schema'
import { getRecipeSession } from '@/lib/auth'

const cacheHeaders = { 'Cache-Control': 'no-store' }

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: cacheHeaders })
}

export async function getRecipeImage({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return errorResponse('Authentifizierung erforderlich.', 401)
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'))
    if (!id.success) return errorResponse('Ungültige Rezept-ID.', 400)
    const images = await db
      .select({ data: recipeImage.data, contentType: recipeImage.contentType })
      .from(recipeImage)
      .innerJoin(recipes, eq(recipeImage.recipeId, recipes.id))
      .where(and(eq(recipes.id, id.data), eq(recipes.userId, session.user.id)))
    const image = images.at(0)
    if (!image) return errorResponse('Kein Rezeptbild vorhanden.', 404)
    return new Response(new Uint8Array(image.data), {
      headers: {
        ...cacheHeaders,
        'Content-Type': image.contentType,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Rezeptbild konnte nicht geladen werden:', error)
    return errorResponse('Rezeptbild konnte nicht geladen werden.', 500)
  }
}

export const Route = createFileRoute('/api/recipe-image')({
  server: { handlers: { GET: getRecipeImage } },
})
