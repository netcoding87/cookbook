import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import {
  createRecipe,
  deleteRecipe,
  getRecipe,
  updateRecipe,
} from '@/routes/api.recipes'
import { getRecipeImage } from '@/routes/api.recipe-image'
import { getAuthenticatedSession } from '@/lib/auth'
import * as schema from '@/db/schema'
import {
  baseURL,
  createVerifiedSession,
  request,
} from '@/test/integration/auth'
import { emailMocks } from '@/test/integration/email'

describe('Recipe API integration', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // Each integration file has its own database, so clearing it only affects
  // the tests of this file.
  beforeEach(async () => {
    emailMocks.messages.length = 0
    await db.delete(schema.verification)
    await db.delete(schema.user)
  })

  it('validates and saves complete recipes for the signed-in owner', async () => {
    const cookie = await createVerifiedSession(
      'recipe-owner@example.test',
      'Recipe Owner',
    )
    const ownerSession = await request('get-session', { headers: { cookie } })
    const ownerId = (await ownerSession.json()).user.id
    const firstId = 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82'
    const secondId = 'd0ad6b0a-a003-40b5-b9a2-65a832f0be82'
    const send = (payload: unknown, auth = cookie) =>
      createRecipe({
        request: new Request(`${baseURL}/api/recipes`, {
          method: 'POST',
          headers: { cookie: auth, 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      })

    expect((await send({ id: firstId, name: 'Suppe' }, '')).status).toBe(401)
    expect((await send({ id: firstId, name: ' ' })).status).toBe(400)
    expect(
      (await send({ id: firstId, name: 'Suppe', category: 'invalid' })).status,
    ).toBe(400)
    expect(
      (
        await send({
          id: firstId,
          name: 'Suppe',
          ingredients: [{ name: ' ', amount: null, unit: null }],
        })
      ).status,
    ).toBe(400)
    expect(
      (
        await send({
          id: firstId,
          name: 'Suppe',
          subtitle: 'Gemüse',
          tags: ['schnell'],
          category: '2',
          rating: 4,
          difficulty: 'easy',
          preparationTime: '10 Minuten',
          ingredients: [{ name: 'Salz', amount: null, unit: null }],
          preparations: '<p onclick="evil()">Text<script>evil()</script></p>',
        })
      ).status,
    ).toBe(201)
    expect((await send({ id: secondId, name: 'Suppe' })).status).toBe(201)
    const saved = await db
      .select()
      .from(schema.recipes)
      .where(eq(schema.recipes.userId, ownerId))
    expect(saved).toHaveLength(2)
    expect(saved.find((item) => item.id === firstId)).toMatchObject({
      name: 'Suppe',
      tags: ['schnell'],
      ingredients: [{ name: 'Salz', amount: null, unit: null }],
      preparations: '<p>Text</p>',
      revision: 1,
      hasImage: false,
    })
    expect(saved.find((item) => item.id === secondId)).toMatchObject({
      name: 'Suppe',
      rating: null,
      difficulty: null,
    })
  })

  it('saves original images atomically and rejects stale or unauthorized edits', async () => {
    const owner = await createVerifiedSession(
      'recipe-image-owner@example.test',
      'Recipe Owner',
    )
    const other = await createVerifiedSession(
      'recipe-image-other@example.test',
      'Other',
    )
    const id = 'e0ad6b0a-a003-40b5-b9a2-65a832f0be82'
    const image = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#ff0000' },
    })
      .png()
      .toBuffer()
    const replacement = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#00ff00' },
    })
      .png()
      .toBuffer()
    const multipart = (
      method: 'POST' | 'PUT',
      cookie: string,
      name: string,
      revision?: number,
      bytes?: Buffer,
      type = 'image/png',
    ) => {
      const form = new FormData()
      form.set('recipe', JSON.stringify({ id, name }))
      form.set('imageAction', bytes ? 'replace' : 'keep')
      if (revision !== undefined) form.set('expectedRevision', String(revision))
      if (bytes)
        form.set(
          'image',
          new File([new Uint8Array(bytes)], 'recipe.png', { type }),
        )
      return new Request(`${baseURL}/api/recipes`, {
        method,
        headers: { cookie },
        body: form,
      })
    }

    expect(
      (
        await createRecipe({
          request: multipart('POST', '', 'A', undefined, image),
        })
      ).status,
    ).toBe(401)
    expect(
      (
        await createRecipe({
          request: multipart('POST', owner, 'A', undefined, image),
        })
      ).status,
    ).toBe(201)
    expect(
      await db
        .select()
        .from(schema.recipeImage)
        .where(eq(schema.recipeImage.recipeId, id)),
    ).toMatchObject([{ data: image, contentType: 'image/png' }])
    const readImage = (cookie: string) =>
      getRecipeImage({
        request: new Request(`${baseURL}/api/recipe-image?id=${id}`, {
          headers: { cookie },
        }),
      })
    const ownerImage = await readImage(owner)
    expect(ownerImage.status).toBe(200)
    expect(ownerImage.headers.get('cache-control')).toBe('no-store')
    expect(ownerImage.headers.get('content-type')).toBe('image/png')
    expect(Buffer.from(await ownerImage.arrayBuffer())).toEqual(image)
    const otherImage = await readImage(other)
    expect(otherImage.status).toBe(404)
    expect(otherImage.headers.get('cache-control')).toBe('no-store')
    expect((await readImage('')).status).toBe(401)

    expect(
      (
        await updateRecipe({
          request: multipart('PUT', other, 'Not owned', 1),
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await updateRecipe({
          request: multipart('PUT', owner, 'A', 1, replacement),
        })
      ).status,
    ).toBe(200)
    expect(
      (
        await updateRecipe({
          request: multipart('PUT', owner, 'A', 1, image),
        })
      ).status,
    ).toBe(409)
    expect(
      (
        await updateRecipe({
          request: multipart('PUT', owner, 'Updated', 2),
        })
      ).status,
    ).toBe(200)
    expect(
      (
        await updateRecipe({
          request: multipart('PUT', owner, 'Invalid', 3, Buffer.from('bad')),
        })
      ).status,
    ).toBe(400)
    expect(
      (
        await updateRecipe({
          request: multipart(
            'PUT',
            owner,
            'Large',
            3,
            Buffer.alloc(10 * 1024 * 1024 + 1),
          ),
        })
      ).status,
    ).toBe(413)
    expect(
      await db.select().from(schema.recipes).where(eq(schema.recipes.id, id)),
    ).toMatchObject([{ name: 'Updated', revision: 3, hasImage: true }])
    const readRecipe = (cookie: string, sessionId?: string) =>
      getRecipe({
        request: new Request(`${baseURL}/api/recipes?id=${id}`, {
          headers: {
            cookie,
            ...(sessionId ? { 'x-cookbook-session': sessionId } : {}),
          },
        }),
      })
    const current = await readRecipe(owner)
    expect(current.status).toBe(200)
    expect(current.headers.get('cache-control')).toBe('no-store')
    const body = await current.json()
    expect(body).toMatchObject({
      id,
      name: 'Updated',
      revision: 3,
      hasImage: true,
    })
    expect(body).not.toHaveProperty('userId')
    expect((await readRecipe(other)).status).toBe(404)
    expect((await readRecipe('')).status).toBe(401)
    expect((await readRecipe(owner, 'different-session')).status).toBe(401)
    expect(
      await db
        .select()
        .from(schema.recipeImage)
        .where(eq(schema.recipeImage.recipeId, id)),
    ).toMatchObject([{ data: replacement }])

    const transaction = db.transaction.bind(db)
    const failedTransaction = vi
      .spyOn(db, 'transaction')
      .mockImplementationOnce((callback, config) =>
        transaction(async (tx) => {
          await callback(tx)
          throw new Error('Simulated transaction failure')
        }, config),
      )
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failed = await updateRecipe({
      request: multipart('PUT', owner, 'Failed', 3, image),
    })
    expect(failed.status).toBe(500)
    expect(log).toHaveBeenCalled()
    failedTransaction.mockRestore()
    log.mockRestore()
    expect(
      await db.select().from(schema.recipes).where(eq(schema.recipes.id, id)),
    ).toMatchObject([{ name: 'Updated', revision: 3, hasImage: true }])
    expect(
      await db
        .select()
        .from(schema.recipeImage)
        .where(eq(schema.recipeImage.recipeId, id)),
    ).toMatchObject([{ data: replacement }])

    const removal = await updateRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'PUT',
        headers: { cookie: owner, 'content-type': 'application/json' },
        body: JSON.stringify({
          recipe: { id, name: 'Updated' },
          expectedRevision: 3,
          imageAction: 'remove',
        }),
      }),
    })
    expect(removal.status).toBe(200)
    expect(
      await db
        .select()
        .from(schema.recipeImage)
        .where(eq(schema.recipeImage.recipeId, id)),
    ).toHaveLength(0)
    expect(
      (
        await updateRecipe({
          request: multipart('PUT', owner, 'Updated', 4, image),
        })
      ).status,
    ).toBe(200)
    const deleted = await deleteRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'DELETE',
        headers: { cookie: owner, 'content-type': 'application/json' },
        body: JSON.stringify({ id }),
      }),
    })
    expect(deleted.status).toBe(200)
    expect(
      await db
        .select()
        .from(schema.recipeImage)
        .where(eq(schema.recipeImage.recipeId, id)),
    ).toHaveLength(0)
  })

  it('sets recipe ownership from the session and prevents cross-user deletion', async () => {
    const ownerCookie = await createVerifiedSession(
      'owner@example.test',
      'Recipe Owner',
    )
    const otherCookie = await createVerifiedSession(
      'other@example.test',
      'Other User',
    )
    const ownerSession = await getAuthenticatedSession(
      new Request(`${baseURL}/`, { headers: { cookie: ownerCookie } }),
    )
    const otherSession = await getAuthenticatedSession(
      new Request(`${baseURL}/`, { headers: { cookie: otherCookie } }),
    )
    if (!ownerSession || !otherSession) {
      throw new Error('Test user sessions were not created')
    }

    const recipeId = 'c08b2b86-284a-4739-81da-c85b947c2ab7'
    const payload = {
      id: recipeId,
      name: 'Private soup',
      userId: 'attacker-controlled-user',
    }
    const anonymousCreate = await createRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    })
    expect(anonymousCreate.status).toBe(401)

    const staleCreate = await createRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'POST',
        headers: {
          cookie: otherCookie,
          'content-type': 'application/json',
          'x-cookbook-session': ownerSession.session.id,
        },
        body: JSON.stringify(payload),
      }),
    })
    expect(staleCreate.status).toBe(401)

    const created = await createRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'POST',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
          'x-cookbook-session': ownerSession.session.id,
        },
        body: JSON.stringify(payload),
      }),
    })
    expect(created.status).toBe(201)

    const storedRecipe = await db
      .select()
      .from(schema.recipes)
      .where(eq(schema.recipes.id, recipeId))
    expect(storedRecipe[0]?.userId).toBe(ownerSession.user.id)

    const foreignDelete = await deleteRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'DELETE',
        headers: {
          cookie: otherCookie,
          'content-type': 'application/json',
          'x-cookbook-session': otherSession.session.id,
        },
        body: JSON.stringify({ id: recipeId }),
      }),
    })
    expect(foreignDelete.status).toBe(404)
    expect(
      await db
        .select()
        .from(schema.recipes)
        .where(eq(schema.recipes.id, recipeId)),
    ).toHaveLength(1)

    const anonymousDelete = await deleteRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: recipeId }),
      }),
    })
    expect(anonymousDelete.status).toBe(401)

    const ownerDelete = await deleteRecipe({
      request: new Request(`${baseURL}/api/recipes`, {
        method: 'DELETE',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
          'x-cookbook-session': ownerSession.session.id,
        },
        body: JSON.stringify({ id: recipeId }),
      }),
    })
    expect(ownerDelete.status).toBe(200)
  })
})
