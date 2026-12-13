import { randomBytes, randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { afterEach, describe, expect, it } from 'vitest'

if (process.env.SHARE_TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.SHARE_TEST_DATABASE_URL
}

describe.skipIf(!process.env.SHARE_TEST_DATABASE_URL)(
  'shared recipe import source',
  () => {
    const ownerId = randomUUID()
    const recipeId = randomUUID()
    const token = randomBytes(32).toString('base64url')

    afterEach(async () => {
      const { db } = await import('@/db')
      const { user } = await import('@/db/schema')
      const { eq } = await import('drizzle-orm')
      await db.delete(user).where(eq(user.id, ownerId))
    })

    async function insertSharedRecipe(enabled: boolean) {
      const { db } = await import('@/db')
      const { user, recipes, recipeShare, recipeImage } =
        await import('@/db/schema')
      await db.insert(user).values({
        id: ownerId,
        name: 'Owner',
        email: `${ownerId}@example.test`,
      })
      await db.insert(recipes).values({
        id: recipeId,
        userId: ownerId,
        name: 'Suppe',
        subtitle: 'Warm',
        tags: ['Winter'],
        category: '2',
        rating: 5,
        difficulty: 'easy',
        servings: '4',
        preparationTime: '10 Min.',
        ingredients: [{ name: 'Wasser', amount: '1', unit: '9' }],
        preparations: '<p>Kochen</p>',
        source: 'Omas Kochbuch',
        revision: 3,
        hasImage: true,
      })
      const image = await sharp({
        create: { width: 2, height: 2, channels: 3, background: '#ffffff' },
      })
        .jpeg()
        .withExif({ IFD0: { Copyright: 'Geheim' } })
        .toBuffer()
      await db
        .insert(recipeImage)
        .values({ recipeId, data: image, contentType: 'image/jpeg' })
      await db.insert(recipeShare).values({ recipeId, token, enabled })
    }

    async function storedState() {
      const { db } = await import('@/db')
      const { recipes, recipeShare } = await import('@/db/schema')
      const { eq } = await import('drizzle-orm')
      const [recipe] = await db
        .select()
        .from(recipes)
        .where(eq(recipes.id, recipeId))
      const [share] = await db
        .select()
        .from(recipeShare)
        .where(eq(recipeShare.recipeId, recipeId))
      return { recipe, share }
    }

    it('imports an enabled share without changing it', async () => {
      await insertSharedRecipe(true)
      const before = await storedState()
      const { loadSharedRecipeImport } = await import('./share-source.server')

      const result = await loadSharedRecipeImport(token)

      expect(result?.recipe).toEqual({
        name: 'Suppe',
        subtitle: 'Warm',
        tags: ['Winter'],
        category: '2',
        difficulty: 'easy',
        servings: '4',
        preparationTime: '10 Min.',
        cookingTime: null,
        restTime: null,
        ingredients: [{ name: 'Wasser', amount: '1', unit: '9' }],
        preparations: '<p>Kochen</p>',
        source: 'Omas Kochbuch',
      })
      expect(result?.recipe).not.toHaveProperty('rating')
      expect(result?.imageFailed).toBe(false)
      const image = Buffer.from(result!.image!.data, 'base64')
      expect((await sharp(image).metadata()).exif).toBeUndefined()
      expect(await storedState()).toEqual(before)
    })

    it('returns null for disabled and missing shares', async () => {
      await insertSharedRecipe(false)
      const { loadSharedRecipeImport } = await import('./share-source.server')
      expect(await loadSharedRecipeImport(token)).toBeNull()
      expect(
        await loadSharedRecipeImport(randomBytes(32).toString('base64url')),
      ).toBeNull()
    })
  },
)
