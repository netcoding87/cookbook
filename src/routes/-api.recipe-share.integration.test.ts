import { randomBytes, randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/auth', () => ({
  getRecipeSession: vi.fn((request: Request) => {
    const id = request.headers.get('x-test-user')
    return Promise.resolve(id ? { user: { id } } : null)
  }),
}))

if (process.env.SHARE_TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.SHARE_TEST_DATABASE_URL
}

describe.skipIf(!process.env.SHARE_TEST_DATABASE_URL)(
  'recipe sharing state',
  () => {
    const ownerId = randomUUID()
    const otherId = randomUUID()
    const recipeId = randomUUID()

    afterEach(async () => {
      const { db } = await import('@/db')
      const { user } = await import('@/db/schema')
      const { inArray } = await import('drizzle-orm')
      await db.delete(user).where(inArray(user.id, [ownerId, otherId]))
      vi.restoreAllMocks()
    })

    it('authorizes changes and rotates links only when re-enabled', async () => {
      const { db } = await import('@/db')
      const { user, recipes, recipeShare, recipeImage } =
        await import('@/db/schema')
      const { eq } = await import('drizzle-orm')
      const { getRecipeShare, updateRecipeShare } =
        await import('./api.recipe-share')
      const { getSharedRecipe } = await import('./api.shared-recipe')
      const { getSharedRecipeImage } = await import('./api.shared-recipe-image')
      await db.insert(user).values([
        { id: ownerId, name: 'Owner', email: `${ownerId}@example.test` },
        { id: otherId, name: 'Other', email: `${otherId}@example.test` },
      ])
      await db.insert(recipes).values({
        id: recipeId,
        userId: ownerId,
        name: 'Soup',
      })
      const image = await sharp({
        create: { width: 1, height: 1, channels: 3, background: '#ffffff' },
      })
        .png()
        .toBuffer()
      await db
        .insert(recipeImage)
        .values({ recipeId, data: image, contentType: 'image/png' })
      const request = (userId?: string, enabled = true) =>
        new Request('http://localhost/api/recipe-share', {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            ...(userId ? { 'x-test-user': userId } : {}),
          },
          body: JSON.stringify({ id: recipeId, enabled }),
        })
      const read = (userId?: string) =>
        getRecipeShare({
          request: new Request(
            `http://localhost/api/recipe-share?id=${recipeId}`,
            { headers: userId ? { 'x-test-user': userId } : {} },
          ),
        })
      const readPublic = (token: string, isImage = false) => {
        const path = isImage ? 'shared-recipe-image' : 'shared-recipe'
        const publicRequest = new Request(
          `http://localhost/api/${path}?token=${token}`,
        )
        return isImage
          ? getSharedRecipeImage({ request: publicRequest })
          : getSharedRecipe({ request: publicRequest })
      }

      expect((await updateRecipeShare({ request: request() })).status).toBe(401)
      expect(
        (await updateRecipeShare({ request: request(otherId) })).status,
      ).toBe(404)
      expect((await read(otherId)).status).toBe(404)
      expect(await (await read(ownerId)).json()).toEqual({
        enabled: false,
        token: null,
      })
      const responses = await Promise.all(
        Array.from({ length: 3 }, () =>
          updateRecipeShare({ request: request(ownerId) }),
        ),
      )
      const results = await Promise.all(
        responses.map((response) => response.json()),
      )
      expect(responses.every((response) => response.status === 200)).toBe(true)
      expect(results[0].token).toMatch(/^[A-Za-z0-9_-]{43}$/)
      expect(results.every((result) => result.token === results[0].token)).toBe(
        true,
      )
      expect((await readPublic(results[0].token)).status).toBe(200)
      expect((await readPublic(results[0].token, true)).status).toBe(200)
      const disabled = await updateRecipeShare({
        request: request(ownerId, false),
      })
      expect(await disabled.json()).toEqual({ enabled: false, token: null })
      expect(await (await read(ownerId)).json()).toEqual({
        enabled: false,
        token: null,
      })
      expect((await readPublic(results[0].token)).status).toBe(404)
      expect((await readPublic(results[0].token, true)).status).toBe(404)
      const reenabled = await Promise.all(
        Array.from({ length: 3 }, () =>
          updateRecipeShare({ request: request(ownerId) }),
        ),
      )
      expect(reenabled.every((response) => response.status === 200)).toBe(true)
      const newResults = await Promise.all(
        reenabled.map((response) => response.json()),
      )
      expect(newResults[0].token).toMatch(/^[A-Za-z0-9_-]{43}$/)
      expect(newResults[0].token).not.toBe(results[0].token)
      expect(
        newResults.every((result) => result.token === newResults[0].token),
      ).toBe(true)
      expect((await readPublic(results[0].token)).status).toBe(404)
      expect((await readPublic(results[0].token, true)).status).toBe(404)
      expect((await readPublic(newResults[0].token)).status).toBe(200)
      expect((await readPublic(newResults[0].token, true)).status).toBe(200)
      expect(await (await read(ownerId)).json()).toEqual(newResults[0])
      await db
        .update(recipes)
        .set({ name: 'Updated soup' })
        .where(eq(recipes.id, recipeId))
      expect((await (await readPublic(newResults[0].token)).json()).name).toBe(
        'Updated soup',
      )
      expect((await read(ownerId)).headers.get('cache-control')).toBe(
        'no-store',
      )
      expect(
        await db
          .select()
          .from(recipeShare)
          .where(eq(recipeShare.recipeId, recipeId)),
      ).toHaveLength(1)
      await db.delete(recipes).where(eq(recipes.id, recipeId))
      expect((await readPublic(newResults[0].token)).status).toBe(404)
      expect((await readPublic(newResults[0].token, true)).status).toBe(404)
    })

    it('reports persistence failures without claiming success', async () => {
      const { db } = await import('@/db')
      const { updateRecipeShare } = await import('./api.recipe-share')
      vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('offline'))
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      const response = await updateRecipeShare({
        request: new Request('http://localhost/api/recipe-share', {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            'x-test-user': ownerId,
          },
          body: JSON.stringify({ id: recipeId, enabled: true }),
        }),
      })
      expect(response.status).toBe(500)
      expect((await response.json()).error).toBeTruthy()
      expect(log).toHaveBeenCalledOnce()
    })

    it('serves only an enabled shared recipe without exposing private interfaces', async () => {
      const { db } = await import('@/db')
      const { user, recipes, recipeShare } = await import('@/db/schema')
      const { eq } = await import('drizzle-orm')
      const { getSharedRecipe } = await import('./api.shared-recipe')
      const { getEnabledSharedRecipeName } =
        await import('@/lib/shared-recipe.server')
      const { getRecipe } = await import('./api.recipes')
      const { proxyRecipes } = await import('./api.electric.recipes')
      const token = randomBytes(32).toString('base64url')
      await db.insert(user).values([
        { id: ownerId, name: 'Owner', email: `${ownerId}@example.test` },
        { id: otherId, name: 'Other', email: `${otherId}@example.test` },
      ])
      await db.insert(recipes).values({
        id: recipeId,
        userId: ownerId,
        name: 'Soup',
        tags: ['private tag'],
      })
      await db.insert(recipeShare).values({ recipeId, token, enabled: true })
      expect(await getEnabledSharedRecipeName(token)).toBe('Soup')
      const read = (value: string, userId?: string) =>
        getSharedRecipe({
          request: new Request(
            `http://localhost/api/shared-recipe?token=${value}`,
            { headers: userId ? { 'x-test-user': userId } : {} },
          ),
        })
      for (const userId of [undefined, otherId]) {
        const response = await read(token, userId)
        const result = await response.json()
        expect(response.status).toBe(200)
        expect(result).toMatchObject({ name: 'Soup', tags: ['private tag'] })
        expect(result).not.toHaveProperty('userId')
        expect(result).not.toHaveProperty('token')
      }
      expect((await read('invalid')).status).toBe(404)
      expect(
        (
          await getRecipe({
            request: new Request(`http://localhost/api/recipes?id=${recipeId}`),
          })
        ).status,
      ).toBe(401)
      expect(
        (
          await getRecipe({
            request: new Request(
              `http://localhost/api/recipes?id=${recipeId}`,
              {
                headers: { 'x-test-user': otherId },
              },
            ),
          })
        ).status,
      ).toBe(404)
      expect(
        (
          await proxyRecipes({
            request: new Request('http://localhost/api/electric/recipes'),
          })
        ).status,
      ).toBe(401)
      await db
        .update(recipes)
        .set({ name: 'Updated' })
        .where(eq(recipes.id, recipeId))
      expect((await (await read(token)).json()).name).toBe('Updated')
      expect(await getEnabledSharedRecipeName(token)).toBe('Updated')
      await db
        .update(recipeShare)
        .set({ enabled: false })
        .where(eq(recipeShare.recipeId, recipeId))
      expect((await read(token)).status).toBe(404)
      expect(await getEnabledSharedRecipeName(token)).toBeNull()
      await db
        .update(recipeShare)
        .set({ enabled: true })
        .where(eq(recipeShare.recipeId, recipeId))
      await db.delete(recipes).where(eq(recipes.id, recipeId))
      expect((await read(token)).status).toBe(404)
      expect(await getEnabledSharedRecipeName(token)).toBeNull()
    })

    it('serves metadata-free images, preserving animations and stored originals', async () => {
      const { db } = await import('@/db')
      const { user, recipes, recipeShare, recipeImage } =
        await import('@/db/schema')
      const { eq } = await import('drizzle-orm')
      const { getSharedRecipeImage } = await import('./api.shared-recipe-image')
      const token = randomBytes(32).toString('base64url')
      await db.insert(user).values({
        id: ownerId,
        name: 'Owner',
        email: `${ownerId}@example.test`,
      })
      await db
        .insert(recipes)
        .values({ id: recipeId, userId: ownerId, name: 'Soup' })
      await db.insert(recipeShare).values({ recipeId, token, enabled: true })
      const read = () =>
        getSharedRecipeImage({
          request: new Request(
            `http://localhost/api/shared-recipe-image?token=${token}`,
          ),
        })
      for (const format of ['jpeg', 'png', 'gif', 'webp'] as const) {
        const animated = format === 'gif' || format === 'webp'
        const pixels = animated
          ? Buffer.concat([Buffer.alloc(48, 10), Buffer.alloc(48, 240)])
          : Buffer.alloc(48, 10)
        const original = await sharp(pixels, {
          raw: {
            width: 4,
            height: animated ? 8 : 4,
            ...(animated ? { pageHeight: 4 } : {}),
            channels: 3,
          },
        })
          .withMetadata()
          .toFormat(format)
          .toBuffer()
        await db
          .insert(recipeImage)
          .values({ recipeId, data: original, contentType: `image/${format}` })
          .onConflictDoUpdate({
            target: recipeImage.recipeId,
            set: { data: original, contentType: `image/${format}` },
          })
        const response = await read()
        expect(response.status).toBe(200)
        const result = Buffer.from(await response.arrayBuffer())
        const metadata = await sharp(result, { animated: true }).metadata()
        expect(metadata.format).toBe(format)
        expect(metadata.exif).toBeUndefined()
        expect(metadata.xmp).toBeUndefined()
        expect(metadata.iptc).toBeUndefined()
        expect(metadata.icc).toBeUndefined()
        if (animated) expect(metadata.pages).toBe(2)
        const [stored] = await db
          .select()
          .from(recipeImage)
          .where(eq(recipeImage.recipeId, recipeId))
        expect(stored.data).toEqual(original)
      }
      await db
        .update(recipeShare)
        .set({ enabled: false })
        .where(eq(recipeShare.recipeId, recipeId))
      expect((await read()).status).toBe(404)
      await db
        .update(recipeShare)
        .set({ enabled: true })
        .where(eq(recipeShare.recipeId, recipeId))
      await db
        .update(recipeImage)
        .set({ data: Buffer.from('corrupt') })
        .where(eq(recipeImage.recipeId, recipeId))
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      const failure = await read()
      expect(failure.status).toBe(500)
      expect(failure.headers.get('content-type')).toContain('application/json')
      expect(log).toHaveBeenCalledOnce()
      await db.delete(recipeImage).where(eq(recipeImage.recipeId, recipeId))
      expect((await read()).status).toBe(404)
    })
  },
)
