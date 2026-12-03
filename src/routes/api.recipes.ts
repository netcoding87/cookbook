import { createFileRoute } from '@tanstack/react-router'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { recipeImage, recipes } from '@/db/schema'
import { getRecipeSession } from '@/lib/auth'
import { recipeSchema } from '@/lib/recipe'
import {
  RecipeImageError,
  maxRecipeImageBytes,
  validateRecipeImage,
} from '@/lib/recipe-image.server'
import { sanitizeRecipePreparation } from '@/lib/recipe-preparation.server'

const recipeInputSchema = recipeSchema.omit({ revision: true, hasImage: true })
const maxRequestBytes = maxRecipeImageBytes + 2 * 1024 * 1024

class RecipeRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

function recipeError(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}

async function readBoundedBody(request: Request) {
  const length = request.headers.get('content-length')
  if (length && Number(length) > maxRequestBytes) {
    throw new RecipeRequestError('Die Anfrage ist zu groß.', 413)
  }
  const reader = request.body?.getReader()
  if (!reader) throw new RecipeRequestError('Ungültige Anfrage.', 400)
  const chunks: Array<Uint8Array> = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxRequestBytes) {
        await reader.cancel()
        throw new RecipeRequestError('Die Anfrage ist zu groß.', 413)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks, total)
}

async function readSaveRequest(request: Request, editing: boolean) {
  const bytes = await readBoundedBody(request)
  const type = request.headers.get('content-type') ?? ''
  let recipe: unknown
  let imageAction: unknown = 'keep'
  let expectedRevision: unknown
  let file: FormDataEntryValue | null = null
  try {
    if (type.startsWith('multipart/form-data')) {
      const body = new Request(request.url, {
        method: 'POST',
        headers: { 'Content-Type': type },
        body: new Uint8Array(bytes),
      })
      const form = await body.formData()
      const rawRecipe = form.get('recipe')
      if (typeof rawRecipe !== 'string') throw new SyntaxError()
      recipe = JSON.parse(rawRecipe)
      imageAction = form.get('imageAction')
      const rawRevision = form.get('expectedRevision')
      expectedRevision =
        typeof rawRevision === 'string' && rawRevision !== ''
          ? Number(rawRevision)
          : undefined
      file = form.get('image')
    } else if (type.startsWith('application/json')) {
      const payload: unknown = JSON.parse(bytes.toString('utf8'))
      if (editing && typeof payload === 'object' && payload !== null) {
        const envelope = z
          .object({
            recipe: z.unknown(),
            expectedRevision: z.number(),
            imageAction: z.enum(['keep', 'remove']).default('keep'),
          })
          .safeParse(payload)
        if (!envelope.success) throw new SyntaxError()
        recipe = envelope.data.recipe
        imageAction = envelope.data.imageAction
        expectedRevision = envelope.data.expectedRevision
      } else {
        recipe = payload
      }
    } else {
      throw new RecipeRequestError('Nicht unterstützter Anfragetyp.', 415)
    }
  } catch (error) {
    if (error instanceof RecipeRequestError) throw error
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new RecipeRequestError('Ungültige Anfrage.', 400)
    }
    throw error
  }

  const parsed = recipeInputSchema.safeParse(recipe)
  const action = z.enum(['keep', 'replace', 'remove']).safeParse(imageAction)
  const revision = z.number().int().positive().safeParse(expectedRevision)
  if (
    !parsed.success ||
    !action.success ||
    (editing && !revision.success) ||
    (!editing && action.data === 'remove') ||
    (action.data === 'replace' && !(file instanceof File)) ||
    (action.data !== 'replace' && file !== null)
  ) {
    throw new RecipeRequestError('Ungültiges Rezept.', 400)
  }
  const image =
    action.data === 'replace' && file instanceof File
      ? await validateRecipeImage(file)
      : null
  const data = parsed.data
  return {
    id: data.id,
    expectedRevision: revision.success ? revision.data : null,
    imageAction: action.data,
    image,
    values: {
      name: data.name,
      subtitle: data.subtitle ?? null,
      tags: data.tags ?? [],
      category: data.category ?? null,
      rating: data.rating ?? null,
      difficulty: data.difficulty ?? null,
      servings: data.servings ?? null,
      preparationTime: data.preparationTime ?? null,
      cookingTime: data.cookingTime ?? null,
      restTime: data.restTime ?? null,
      ingredients: data.ingredients ?? [],
      preparations:
        data.preparations == null
          ? null
          : sanitizeRecipePreparation(data.preparations),
      source: data.source ?? null,
    },
  }
}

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

export async function getRecipe({ request }: { request: Request }) {
  try {
    const session = await getRecipeSession(request)
    if (!session) return recipeError('Authentifizierung erforderlich.', 401)
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'))
    if (!id.success) return recipeError('Ungültige Rezept-ID.', 400)
    const found = await db
      .select()
      .from(recipes)
      .where(and(eq(recipes.id, id.data), eq(recipes.userId, session.user.id)))
    const recipe = found.at(0)
    if (!recipe) return recipeError('Rezept nicht gefunden.', 404)
    const { userId: _userId, ...data } = recipe
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Rezept konnte nicht geladen werden:', error)
    return recipeError('Rezept konnte nicht geladen werden.', 500)
  }
}

export async function createRecipe({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
  if (!session) return recipeError('Authentifizierung erforderlich.', 401)

  try {
    const input = await readSaveRequest(request, false)
    const txid = await db.transaction(async (tx) => {
      await tx.insert(recipes).values({
        id: input.id,
        ...input.values,
        userId: session.user.id,
        hasImage: input.image !== null,
      })
      if (input.image) {
        await tx.insert(recipeImage).values({
          recipeId: input.id,
          ...input.image,
        })
      }
      return transactionId(tx)
    })
    return Response.json({ txid }, { status: 201 })
  } catch (error) {
    if (
      error instanceof RecipeRequestError ||
      error instanceof RecipeImageError
    )
      return recipeError(error.message, error.status)
    console.error('Rezept konnte nicht angelegt werden:', error)
    return recipeError('Das Rezept konnte nicht angelegt werden.', 500)
  }
}

export async function updateRecipe({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
  if (!session) return recipeError('Authentifizierung erforderlich.', 401)

  try {
    const input = await readSaveRequest(request, true)
    if (input.expectedRevision === null)
      return recipeError('Ungültige Rezeptversion.', 400)
    const expectedRevision = input.expectedRevision
    const result = await db.transaction(async (tx) => {
      const updated = await tx
        .update(recipes)
        .set({
          ...input.values,
          revision: sql`${recipes.revision} + 1`,
          ...(input.imageAction === 'replace'
            ? { hasImage: true }
            : input.imageAction === 'remove'
              ? { hasImage: false }
              : {}),
        })
        .where(
          and(
            eq(recipes.id, input.id),
            eq(recipes.userId, session.user.id),
            eq(recipes.revision, expectedRevision),
          ),
        )
        .returning({ id: recipes.id })
      if (updated.length === 0) {
        const owned = await tx
          .select({ id: recipes.id })
          .from(recipes)
          .where(
            and(eq(recipes.id, input.id), eq(recipes.userId, session.user.id)),
          )
        return { status: owned.length ? 'conflict' : 'missing' } as const
      }
      if (input.imageAction === 'remove') {
        await tx.delete(recipeImage).where(eq(recipeImage.recipeId, input.id))
      } else if (input.image) {
        await tx
          .insert(recipeImage)
          .values({ recipeId: input.id, ...input.image })
          .onConflictDoUpdate({
            target: recipeImage.recipeId,
            set: input.image,
          })
      }
      return { status: 'saved', txid: await transactionId(tx) } as const
    })
    if (result.status === 'conflict')
      return recipeError('Das Rezept wurde zwischenzeitlich geändert.', 409)
    if (result.status === 'missing')
      return recipeError('Rezept nicht gefunden.', 404)
    return Response.json({ txid: result.txid })
  } catch (error) {
    if (
      error instanceof RecipeRequestError ||
      error instanceof RecipeImageError
    )
      return recipeError(error.message, error.status)
    console.error('Rezept konnte nicht gespeichert werden:', error)
    return recipeError('Das Rezept konnte nicht gespeichert werden.', 500)
  }
}

export async function deleteRecipe({ request }: { request: Request }) {
  const session = await getRecipeSession(request)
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
  server: {
    handlers: {
      GET: getRecipe,
      POST: createRecipe,
      PUT: updateRecipe,
      DELETE: deleteRecipe,
    },
  },
})
