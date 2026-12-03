import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/email', () => ({
  sendAuthEmail: vi.fn().mockResolvedValue(undefined),
}))

describe.skipIf(!process.env.RECIPE_ELECTRIC_TEST_URL)(
  'authenticated recipe synchronization',
  () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('synchronizes structured fields and empty defaults for the signed-in owner', async () => {
      const { db } = await import('@/db')
      const { user, recipes } = await import('@/db/schema')
      const { eq } = await import('drizzle-orm')
      const { handleAuthRequest } = await import('@/routes/api.auth.$')
      const { proxyRecipes } = await import('@/routes/api.electric.recipes')
      const { createRecipe, updateRecipe } =
        await import('@/routes/api.recipes')
      const { createRecipeScope } = await import('./collections')
      const base = process.env.BETTER_AUTH_URL
      const email = `shape-${randomUUID()}@example.test`
      const password = 'Correct-horse-battery-staple1'
      const request = (path: string, init?: RequestInit) =>
        handleAuthRequest({
          request: new Request(`${base}/api/auth/${path}`, init),
        })

      const signup = await request('sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Shape test', email, password }),
      })
      expect(signup.ok).toBe(true)
      const owners = await db
        .update(user)
        .set({ emailVerified: true })
        .where(eq(user.email, email))
        .returning()
      const owner = owners.at(0)
      if (!owner) throw new Error('Test user was not created')

      try {
        const signin = await request('sign-in/email', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email, password }),
        })
        expect(signin.ok).toBe(true)
        const cookie = signin.headers
          .getSetCookie()
          .map((value) => value.split(';', 1)[0])
          .join('; ')
        const sessionResponse = await request('get-session', {
          headers: { cookie },
        })
        const session = await sessionResponse.json()
        const fullId = randomUUID()
        const minimalId = randomUUID()
        const ingredients = [
          { name: 'Mehl', amount: '½', unit: '7' },
          { name: 'Salz', amount: null, unit: null },
        ]
        await db.insert(recipes).values([
          {
            id: fullId,
            name: 'Full',
            userId: owner.id,
            tags: ['vegetarisch'],
            ingredients,
            preparationTime: 'über Nacht',
            hasImage: true,
          },
          { id: minimalId, name: 'Minimal', userId: owner.id },
        ])

        const nativeFetch = globalThis.fetch
        vi.stubGlobal(
          'fetch',
          (input: RequestInfo | URL, init?: RequestInit) => {
            const url = new URL(input.toString(), base)
            if (
              url.pathname !== '/api/electric/recipes' &&
              url.pathname !== '/api/recipes'
            ) {
              return nativeFetch(input, init)
            }
            const headers = new Headers(init?.headers)
            headers.set('cookie', cookie)
            const authenticated = new Request(url, { ...init, headers })
            if (url.pathname === '/api/electric/recipes')
              return proxyRecipes({ request: authenticated })
            if (init?.method === 'POST')
              return createRecipe({ request: authenticated })
            if (init?.method === 'PUT')
              return updateRecipe({ request: authenticated })
            throw new Error('Unexpected request method')
          },
        )
        const scope = createRecipeScope(session.session.id)
        try {
          await scope.collection.preload()
          expect(scope.collection.get(fullId)).toMatchObject({
            tags: ['vegetarisch'],
            ingredients,
            preparationTime: 'über Nacht',
            revision: 1,
            hasImage: true,
          })
          expect(scope.collection.get(minimalId)).toMatchObject({
            tags: [],
            ingredients: [],
            revision: 1,
            hasImage: false,
          })
          const createdId = randomUUID()
          const imageData = await sharp({
            create: {
              width: 10,
              height: 10,
              channels: 3,
              background: '#ff0000',
            },
          })
            .png()
            .toBuffer()
          const image = new File([new Uint8Array(imageData)], 'recipe.png', {
            type: 'image/png',
          })
          await scope.createRecipe(
            { id: createdId, name: 'Created', tags: ['new'] },
            { action: 'replace', file: image },
          )
          expect(scope.collection.get(createdId)).toMatchObject({
            name: 'Created',
            tags: ['new'],
            revision: 1,
            hasImage: true,
          })
          await scope.updateRecipe(
            { id: createdId, name: 'Updated', tags: ['updated'] },
            1,
            { action: 'keep' },
          )
          expect(scope.collection.get(createdId)).toMatchObject({
            name: 'Updated',
            tags: ['updated'],
            revision: 2,
          })
          await expect(
            scope.updateRecipe({ id: createdId, name: 'Stale' }, 1, {
              action: 'keep',
            }),
          ).rejects.toThrow('Das Rezept wurde zwischenzeitlich geändert.')
          expect(scope.collection.get(createdId)).toMatchObject({
            name: 'Updated',
            revision: 2,
          })
        } finally {
          await scope.dispose()
        }
      } finally {
        await db.delete(user).where(eq(user.id, owner.id))
      }
    }, 30000)
  },
)
