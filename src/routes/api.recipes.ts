import { createFileRoute } from '@tanstack/react-router'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { recipes } from '@/db/schema'
import { getAuthenticatedSession } from '@/lib/auth'
import { recipeSchema } from '@/lib/recipe'

async function readJson(request: Request) {
  try {
    return await request.json()
  } catch (error) {
    if (error instanceof SyntaxError) return null
    throw error
  }
}

async function transactionId(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
) {
  const result = await tx.execute<{ txid: string }>(
    sql`select pg_current_xact_id()::xid::text as txid`,
  )
  const value = result.rows[0]?.txid
  if (!value) throw new Error('Could not obtain transaction ID')
  return Number(value)
}

export async function createRecipe({ request }: { request: Request }) {
  const session = await getAuthenticatedSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401 },
    )
  }

  const parsed = recipeSchema.safeParse(await readJson(request))
  if (!parsed.success) {
    return Response.json({ error: 'Ungültiges Rezept.' }, { status: 400 })
  }
  const txid = await db.transaction(async (tx) => {
    await tx.insert(recipes).values({ ...parsed.data, userId: session.user.id })
    return transactionId(tx)
  })
  return Response.json({ txid }, { status: 201 })
}

export async function deleteRecipe({ request }: { request: Request }) {
  const session = await getAuthenticatedSession(request)
  if (!session) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401 },
    )
  }

  const parsed = z.object({ id: z.uuid() }).safeParse(await readJson(request))
  if (!parsed.success) {
    return Response.json({ error: 'Ungültige Rezept-ID.' }, { status: 400 })
  }
  const txid = await db.transaction(async (tx) => {
    const deleted = await tx
      .delete(recipes)
      .where(
        and(
          eq(recipes.id, parsed.data.id),
          eq(recipes.userId, session.user.id),
        ),
      )
      .returning()
    if (deleted.length === 0) return null
    return transactionId(tx)
  })
  if (txid === null) {
    return Response.json({ error: 'Rezept nicht gefunden.' }, { status: 404 })
  }
  return Response.json({ txid })
}

export const Route = createFileRoute('/api/recipes')({
  server: { handlers: { POST: createRecipe, DELETE: deleteRecipe } },
})
