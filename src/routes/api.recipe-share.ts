import { randomBytes } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { recipeShare, recipes } from '@/db/schema'
import { getRecipeSession } from '@/lib/auth'

const headers = { 'Cache-Control': 'no-store' }
const updateSchema = z.object({
  id: z.uuid(),
  enabled: z.boolean(),
})

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status, headers })
}

export async function getRecipeShare({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return errorResponse('Authentifizierung erforderlich.', 401)
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'))
    if (!id.success) return errorResponse('Ungültige Rezept-ID.', 400)
    const rows = await db
      .select({ enabled: recipeShare.enabled, token: recipeShare.token })
      .from(recipes)
      .leftJoin(recipeShare, eq(recipeShare.recipeId, recipes.id))
      .where(and(eq(recipes.id, id.data), eq(recipes.userId, session.user.id)))
      .limit(1)
    const row = rows.at(0)
    if (!row) return errorResponse('Rezept nicht gefunden.', 404)
    return Response.json(
      { enabled: row.enabled === true, token: row.enabled ? row.token : null },
      { headers },
    )
  } catch {
    console.error('Rezeptfreigabe konnte nicht geladen werden.')
    return errorResponse('Rezeptfreigabe konnte nicht geladen werden.', 500)
  }
}

export async function updateRecipeShare({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return errorResponse('Authentifizierung erforderlich.', 401)
    let payload: unknown
    try {
      payload = await request.json()
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      return errorResponse('Ungültige Anfrage.', 400)
    }
    const input = updateSchema.safeParse(payload)
    if (!input.success) return errorResponse('Ungültige Anfrage.', 400)

    const result = await db.transaction(async (tx) => {
      const owned = await tx
        .select({ id: recipes.id })
        .from(recipes)
        .where(
          and(
            eq(recipes.id, input.data.id),
            eq(recipes.userId, session.user.id),
          ),
        )
        .for('update')
      if (!owned.length) return null

      if (!input.data.enabled) {
        await tx
          .update(recipeShare)
          .set({ enabled: false })
          .where(eq(recipeShare.recipeId, input.data.id))
        return { enabled: false, token: null }
      }

      const token = randomBytes(32).toString('base64url')
      const shares = await tx
        .insert(recipeShare)
        .values({
          recipeId: input.data.id,
          token,
          enabled: true,
        })
        .onConflictDoUpdate({
          target: recipeShare.recipeId,
          set: {
            enabled: true,
            token: sql`CASE WHEN ${recipeShare.enabled} THEN ${recipeShare.token} ELSE ${token} END`,
          },
        })
        .returning({ token: recipeShare.token })
      const share = shares.at(0)
      if (!share) throw new Error('Recipe sharing update returned no row')
      return { enabled: true, token: share.token }
    })
    if (!result) return errorResponse('Rezept nicht gefunden.', 404)
    return Response.json(result, { headers })
  } catch {
    console.error('Rezeptfreigabe konnte nicht gespeichert werden.')
    return errorResponse('Rezeptfreigabe konnte nicht gespeichert werden.', 500)
  }
}

export const Route = createFileRoute('/api/recipe-share')({
  server: {
    handlers: { GET: getRecipeShare, PUT: updateRecipeShare },
  },
})
