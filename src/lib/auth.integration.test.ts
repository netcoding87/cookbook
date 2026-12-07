import { readFile } from 'node:fs/promises'
import { hashPassword } from 'better-auth/crypto'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const emailMocks = vi.hoisted(() => {
  const messages: Array<{
    from: string
    to: string
    subject: string
    text: string
  }> = []
  const sendMail = vi.fn((message: (typeof messages)[number]) => {
    messages.push(message)
    return Promise.resolve({ accepted: [message.to], rejected: [] })
  })
  return {
    messages,
    sendMail,
    createTransport: vi.fn(() => ({ sendMail })),
  }
})

vi.mock('nodemailer', () => ({
  default: { createTransport: emailMocks.createTransport },
}))

const databaseUrl =
  process.env.AUTH_TEST_DATABASE_URL ??
  'postgresql://test:test@localhost:5432/test'
process.env.DATABASE_URL = databaseUrl
process.env.BETTER_AUTH_URL = 'http://localhost:5371'
process.env.BETTER_AUTH_SECRET = 'test-secret-that-is-not-for-production'
process.env.SMTP_HOST = 'smtp.example.test'
process.env.SMTP_PORT = '587'
process.env.SMTP_SECURE = 'false'
process.env.SMTP_USER = 'smtp-test-user'
process.env.SMTP_PASSWORD = 'smtp-test-password'
process.env.SMTP_FROM = 'Cookbook <no-reply@example.test>'

const [
  { db },
  { handleAuthRequest },
  { createRecipe, deleteRecipe, getRecipe, updateRecipe },
  { getRecipeImage },
  { proxyRecipes },
  { getAvatar, putAvatar, deleteAvatar },
  { getPasswordAvailability },
  { getAuthenticatedSession },
  schema,
  { eq, sql },
] = await Promise.all([
  import('@/db'),
  import('../routes/api.auth.$'),
  import('../routes/api.recipes'),
  import('../routes/api.recipe-image'),
  import('../routes/api.electric.recipes'),
  import('../routes/api.avatar'),
  import('../routes/api.account.password'),
  import('./auth'),
  import('@/db/schema'),
  import('drizzle-orm'),
])

const baseURL = process.env.BETTER_AUTH_URL
const testEmail = 'auth-flow@example.test'
const testPassword = 'Correct-horse-battery-staple1'
function request(path: string, init?: RequestInit) {
  return handleAuthRequest({
    request: new Request(`${baseURL}/api/auth/${path}`, init),
  })
}

function cookieHeader(response: Response) {
  const cookies = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';', 1)[0])
  if (cookies.length === 0)
    throw new Error('Auth response did not set a cookie')
  return cookies.join('; ')
}

async function createVerifiedSession(email: string, name: string) {
  const signup = await request('sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, email, password: testPassword }),
  })
  if (!signup.ok) throw new Error('Test user sign-up failed')

  const verificationLink = emailMocks.messages
    .at(-1)
    ?.text.match(/https?:\/\/[^\s]+/)?.[0]
  if (!verificationLink) {
    throw new Error('Verification email did not contain a link')
  }
  const verificationResponse = await handleAuthRequest({
    request: new Request(verificationLink, { redirect: 'manual' }),
  })
  if (![200, 302, 303].includes(verificationResponse.status)) {
    throw new Error('Test user email verification failed')
  }

  const signin = await request('sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: testPassword }),
  })
  if (!signin.ok) throw new Error('Test user sign-in failed')
  return cookieHeader(signin)
}

describe.skipIf(!process.env.AUTH_TEST_DATABASE_URL)(
  'Better Auth API integration',
  () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    beforeEach(async () => {
      emailMocks.messages.length = 0
      await db.delete(schema.verification)
      await db.delete(schema.user)
    })

    it('migrates existing names without changing account data', async () => {
      const email = 'migration@example.test'
      await createVerifiedSession(email, 'Previous Name')
      const [owner] = await db.select().from(schema.user)
      await db
        .update(schema.user)
        .set({ name: 'Previous Name' })
        .where(eq(schema.user.id, owner.id))
      await db.insert(schema.user).values({
        id: 'unverified-migration-user',
        email: 'unverified@example.test',
        name: 'Another Name',
        emailVerified: false,
      })
      await db.insert(schema.recipes).values({
        id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
        userId: owner.id,
        name: 'Existing recipe',
      })
      await db.insert(schema.userAvatar).values({
        userId: owner.id,
        data: Buffer.from('existing avatar'),
        contentType: 'image/png',
      })

      const usersBefore = await db.select().from(schema.user)
      const accountsBefore = await db.select().from(schema.account)
      const recipesBefore = await db.select().from(schema.recipes)
      const avatarsBefore = await db.select().from(schema.userAvatar)
      const migration = await readFile(
        new URL(
          '../../drizzle/0005_use_email_for_auth_name.sql',
          import.meta.url,
        ),
        'utf8',
      )
      await db.execute(sql.raw(migration))

      const usersAfter = await db.select().from(schema.user)
      expect(usersAfter).toEqual(
        usersBefore.map((user) => ({ ...user, name: user.email })),
      )
      expect(await db.select().from(schema.account)).toEqual(accountsBefore)
      expect(await db.select().from(schema.recipes)).toEqual(recipesBefore)
      expect(await db.select().from(schema.userAvatar)).toEqual(avatarsBefore)

      const signin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password: testPassword }),
      })
      expect(signin.status).toBe(200)
    })

    it('uses the normalized email as the name and rejects name updates', async () => {
      const cookie = await createVerifiedSession(
        'Name-Test@Example.Test',
        'A different name',
      )
      const [created] = await db.select().from(schema.user)
      expect(created.email).toBe('name-test@example.test')
      expect(created.name).toBe(created.email)

      const update = await request('update-user', {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Another name' }),
      })
      expect(update.status).toBe(400)
      const [unchanged] = await db.select().from(schema.user)
      expect(unchanged.name).toBe(unchanged.email)

      const imageUpdate = await request('update-user', {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify({ image: 'https://example.test/avatar.png' }),
      })
      expect(imageUpdate.status).toBe(200)
      const [updated] = await db.select().from(schema.user)
      expect(updated.image).toBe('https://example.test/avatar.png')
      expect(updated.name).toBe(updated.email)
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
        (await send({ id: firstId, name: 'Suppe', category: 'invalid' }))
          .status,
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
        if (revision !== undefined)
          form.set('expectedRevision', String(revision))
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

    it('isolates, validates, and removes custom avatars with the user account', async () => {
      const ownerCookie = await createVerifiedSession(
        'avatar-owner@example.test',
        'Owner',
      )
      const otherCookie = await createVerifiedSession(
        'avatar-other@example.test',
        'Other',
      )
      const owner = await request('get-session', {
        headers: { cookie: ownerCookie },
      })
      const ownerId = (await owner.json()).user.id
      const image = await sharp({
        create: { width: 32, height: 32, channels: 3, background: '#ff0000' },
      })
        .jpeg()
        .withMetadata()
        .toBuffer()
      const avatarRequest = (
        method: string,
        cookie?: string,
        data?: Buffer,
        type = 'image/jpeg',
      ) =>
        new Request(`${baseURL}/api/avatar`, {
          method,
          headers: {
            ...(cookie ? { cookie } : {}),
            ...(data ? { 'content-type': type } : {}),
          },
          body: data ? new Uint8Array(data) : undefined,
        })

      const unauthorized = await getAvatar({ request: avatarRequest('GET') })
      expect(unauthorized.status).toBe(401)
      expect(unauthorized.headers.get('cache-control')).toBe('no-store')
      const saved = await putAvatar({
        request: avatarRequest('PUT', ownerCookie, image),
      })
      expect(saved.status).toBe(204)
      expect(saved.headers.get('cache-control')).toBe('no-store')
      const response = await getAvatar({
        request: avatarRequest('GET', ownerCookie),
      })
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe('image/png')
      expect(response.headers.get('cache-control')).toBe('no-store')
      const metadata = await sharp(
        Buffer.from(await response.arrayBuffer()),
      ).metadata()
      expect(metadata.width).toBe(32)
      expect(metadata.exif).toBeUndefined()
      expect(
        (await getAvatar({ request: avatarRequest('GET', otherCookie) }))
          .status,
      ).toBe(404)
      expect(
        (await deleteAvatar({ request: avatarRequest('DELETE', otherCookie) }))
          .status,
      ).toBe(204)

      const before = await db
        .select()
        .from(schema.userAvatar)
        .where(eq(schema.userAvatar.userId, ownerId))
      const large = await sharp({
        create: { width: 513, height: 513, channels: 3, background: '#ffffff' },
      })
        .png()
        .toBuffer()
      const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        for (const [body, type, status] of [
          [image, 'image/gif', 415],
          [Buffer.from('bad image'), 'image/png', 400],
          [image, 'image/png', 400],
          [large, 'image/png', 400],
          [Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png', 413],
        ] as const) {
          const invalid = await putAvatar({
            request: avatarRequest('PUT', ownerCookie, body, type),
          })
          expect(invalid.status).toBe(status)
          expect(invalid.headers.get('cache-control')).toBe('no-store')
        }
      } finally {
        log.mockRestore()
      }
      expect(
        await db
          .select()
          .from(schema.userAvatar)
          .where(eq(schema.userAvatar.userId, ownerId)),
      ).toEqual(before)
      await expect(
        db.insert(schema.userAvatar).values({
          userId: ownerId,
          data: image,
          contentType: 'image/jpeg',
        }),
      ).rejects.toThrow()
      await db.delete(schema.user).where(eq(schema.user.id, ownerId))
      expect(
        await db
          .select()
          .from(schema.userAvatar)
          .where(eq(schema.userAvatar.userId, ownerId)),
      ).toHaveLength(0)
    })

    it('reports avatar service failures without caching', async () => {
      const cookie = await createVerifiedSession(testEmail, 'Auth Flow')
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      const select = vi.spyOn(db, 'select').mockImplementationOnce(() => {
        throw new Error('database unavailable')
      })
      try {
        const response = await getAvatar({
          request: new Request(`${baseURL}/api/avatar`, {
            headers: { cookie },
          }),
        })
        expect(response.status).toBe(500)
        expect(response.headers.get('cache-control')).toBe('no-store')
      } finally {
        select.mockRestore()
        log.mockRestore()
      }
    })

    it('distinguishes social-only and linked accounts with passwords', async () => {
      const socialCookie = await createVerifiedSession(
        'social@example.test',
        'Social',
      )
      const linkedCookie = await createVerifiedSession(
        'linked@example.test',
        'Linked',
      )
      const socialSession = await request('get-session', {
        headers: { cookie: socialCookie },
      })
      const socialId = (await socialSession.json()).user.id
      const linkedSession = await request('get-session', {
        headers: { cookie: linkedCookie },
      })
      const linkedId = (await linkedSession.json()).user.id
      await db.delete(schema.account).where(eq(schema.account.userId, socialId))
      await db.insert(schema.account).values([
        {
          id: 'social-only',
          accountId: 'social-only',
          providerId: 'google',
          userId: socialId,
        },
        {
          id: 'social-linked',
          accountId: 'social-linked',
          providerId: 'google',
          userId: linkedId,
        },
        {
          id: 'empty-credential',
          accountId: 'empty-credential',
          providerId: 'credential',
          userId: socialId,
        },
      ])
      const availability = (cookie?: string) =>
        getPasswordAvailability({
          request: new Request(`${baseURL}/api/account/password`, {
            headers: cookie ? { cookie } : undefined,
          }),
        })
      const anonymous = await availability()
      expect(anonymous.status).toBe(401)
      expect(anonymous.headers.get('cache-control')).toBe('no-store')
      const social = await availability(socialCookie)
      expect(await social.json()).toEqual({ hasPassword: false })
      const linked = await availability(linkedCookie)
      expect(await linked.json()).toEqual({ hasPassword: true })
      expect(linked.headers.get('cache-control')).toBe('no-store')
      const change = await request('change-password', {
        method: 'POST',
        headers: { cookie: socialCookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword: testPassword,
          newPassword: 'Another-password2',
        }),
      })
      expect(change.status).toBe(400)
      expect(
        (
          await db
            .select()
            .from(schema.account)
            .where(eq(schema.account.id, 'empty-credential'))
        )[0]?.password,
      ).toBeNull()
    })

    it('enforces password requirements when registering or changing a password', async () => {
      for (const password of [
        'shortA1',
        'lowercase1',
        'UPPERCASE1',
        'NoNumber',
      ]) {
        const signup = await request('sign-up/email', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'Auth Flow',
            email: testEmail,
            password,
          }),
        })
        expect(signup.status).toBe(400)
        await expect(signup.json()).resolves.toMatchObject({
          code: 'PASSWORD_REQUIREMENTS_NOT_MET',
        })
      }
      expect(await db.select().from(schema.user)).toHaveLength(0)

      const cookies = await createVerifiedSession(testEmail, 'Auth Flow')
      const change = await request('change-password', {
        method: 'POST',
        headers: { cookie: cookies, 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword: testPassword,
          newPassword: 'weakpassword1',
        }),
      })
      expect(change.status).toBe(400)
      await expect(change.json()).resolves.toMatchObject({
        code: 'PASSWORD_REQUIREMENTS_NOT_MET',
      })

      const signin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      expect(signin.status).toBe(200)
    })

    it('continues to accept existing passwords that do not meet the new rules', async () => {
      await createVerifiedSession(testEmail, 'Existing User')
      const oldPassword = 'oldpassword1'
      await db
        .update(schema.account)
        .set({ password: await hashPassword(oldPassword) })
        .where(eq(schema.account.providerId, 'credential'))

      const signin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: oldPassword }),
      })
      expect(signin.status).toBe(200)
    })

    it('changes an existing password while preserving both sessions', async () => {
      const firstCookie = await createVerifiedSession(testEmail, 'Auth Flow')
      const secondSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      const secondCookie = cookieHeader(secondSignin)
      const newPassword = 'Another-secure-password2'

      const stale = await request('change-password', {
        method: 'POST',
        headers: {
          cookie: firstCookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': 'previous-session',
        },
        body: JSON.stringify({
          currentPassword: testPassword,
          newPassword,
          revokeOtherSessions: false,
        }),
      })
      expect(stale.status).toBe(401)

      const wrong = await request('change-password', {
        method: 'POST',
        headers: { cookie: firstCookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword: 'Wrong-password1',
          newPassword,
          revokeOtherSessions: false,
        }),
      })
      expect(wrong.status).toBe(400)
      expect(await wrong.json()).toMatchObject({ code: 'INVALID_PASSWORD' })

      const change = await request('change-password', {
        method: 'POST',
        headers: { cookie: firstCookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword: testPassword,
          newPassword,
          revokeOtherSessions: false,
        }),
      })
      expect(change.status).toBe(200)
      for (const cookie of [firstCookie, secondCookie]) {
        const response = await request('get-session', { headers: { cookie } })
        expect((await response.json()).user.email).toBe(testEmail)
      }
      const oldSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      expect(oldSignin.status).toBe(401)
      const newSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: newPassword }),
      })
      expect(newSignin.status).toBe(200)
    })

    it('requires email verification before sign-in and supports sign-out', async () => {
      const signup = await request('sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Auth Flow',
          email: testEmail,
          password: testPassword,
        }),
      })

      expect(signup.status).toBe(200)
      expect(signup.headers.getSetCookie()).toHaveLength(0)
      expect((await signup.json()).user.emailVerified).toBe(false)
      expect(emailMocks.messages).toHaveLength(1)
      expect(emailMocks.messages[0]?.to).toBe(testEmail)

      const unverifiedSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      expect(unverifiedSignin.ok).toBe(false)
      expect(unverifiedSignin.headers.getSetCookie()).toHaveLength(0)

      const verificationLink =
        emailMocks.messages[0]?.text.match(/https?:\/\/[^\s]+/)?.[0]
      if (!verificationLink) {
        throw new Error('Verification email did not contain a link')
      }
      const verificationResponse = await handleAuthRequest({
        request: new Request(verificationLink, { redirect: 'manual' }),
      })
      expect([200, 302, 303]).toContain(verificationResponse.status)

      const storedUser = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.email, testEmail))
      expect(storedUser[0]?.emailVerified).toBe(true)

      const signin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      expect(signin.status).toBe(200)
      const cookies = cookieHeader(signin)

      const sessionResponse = await request('get-session', {
        headers: { cookie: cookies },
      })
      expect((await sessionResponse.json()).user.email).toBe(testEmail)

      const signout = await request('sign-out', {
        method: 'POST',
        headers: { cookie: cookies },
      })
      expect(signout.status).toBe(200)

      const signedOutSession = await request('get-session', {
        headers: { cookie: cookies },
      })
      await expect(signedOutSession.json()).resolves.toBeNull()
    })

    it('resets the password and revokes existing sessions', async () => {
      const firstCookie = await createVerifiedSession(testEmail, 'Reset User')
      const secondSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      expect(secondSignin.status).toBe(200)
      const secondCookie = cookieHeader(secondSignin)

      const resetRequest = await request('request-password-reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          redirectTo: '/reset-password',
        }),
      })
      expect(resetRequest.status).toBe(200)
      const link = emailMocks.messages
        .at(-1)
        ?.text.match(/https?:\/\/[^\s]+/)?.[0]
      if (!link) throw new Error('Reset email did not contain a link')
      expect(emailMocks.messages.at(-1)?.to).toBe(testEmail)
      const token = new URL(link).pathname.split('/').at(-1)
      expect(token).toBeTruthy()
      const newPassword = 'New-password-example2'
      const reset = await request('reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      })
      expect(reset.status).toBe(200)
      for (const cookie of [firstCookie, secondCookie]) {
        const session = await request('get-session', { headers: { cookie } })
        await expect(session.json()).resolves.toBeNull()
      }
      const oldSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
      expect(oldSignin.status).toBe(401)
      const newSignin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: newPassword }),
      })
      expect(newSignin.status).toBe(200)
    })

    it('does not disclose account existence on reset requests or delivery failures', async () => {
      await createVerifiedSession(testEmail, 'Reset User')
      const requestReset = (email: string) =>
        request('request-password-reset', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email, redirectTo: '/reset-password' }),
        })
      const known = await requestReset(testEmail)
      const unknown = await requestReset('unknown@example.test')
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      emailMocks.sendMail.mockRejectedValueOnce(
        new Error('SMTP failed with sensitive details'),
      )
      try {
        const failed = await requestReset(testEmail)
        expect([known.status, unknown.status, failed.status]).toEqual([
          200, 200, 200,
        ])
        const bodies = await Promise.all([
          known.json(),
          unknown.json(),
          failed.json(),
        ])
        expect(bodies[1]).toEqual(bodies[0])
        expect(bodies[2]).toEqual(bodies[0])
        expect(log).toHaveBeenCalledWith('Password reset email delivery failed')
        expect(log).not.toHaveBeenCalledWith(
          expect.stringContaining('sensitive'),
        )
      } finally {
        log.mockRestore()
      }
    })

    it('enforces expiry, single use, password policy, and separate email verification', async () => {
      const signup = await request('sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Unverified User',
          email: testEmail,
          password: testPassword,
        }),
      })
      expect(signup.status).toBe(200)
      const requestToken = async () => {
        const before = Date.now()
        const response = await request('request-password-reset', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: testEmail,
            redirectTo: '/reset-password',
          }),
        })
        expect(response.status).toBe(200)
        const link = emailMocks.messages
          .at(-1)
          ?.text.match(/https?:\/\/[^\s]+/)?.[0]
        if (!link) throw new Error('Reset email did not contain a link')
        const token = new URL(link).pathname.split('/').at(-1)
        if (!token) throw new Error('Reset link did not contain a token')
        const [record] = await db
          .select()
          .from(schema.verification)
          .where(eq(schema.verification.identifier, `reset-password:${token}`))
        expect(record.expiresAt.getTime()).toBeGreaterThanOrEqual(
          before + 3_600_000,
        )
        expect(record.expiresAt.getTime()).toBeLessThanOrEqual(
          Date.now() + 3_600_000,
        )
        return token
      }
      const reset = (token: string, newPassword: string) =>
        request('reset-password', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token, newPassword }),
        })
      const first = await requestToken()
      const second = await requestToken()
      expect((await reset(first, 'weakpassword1')).ok).toBe(false)
      expect((await reset(first, 'First-reset-password2')).status).toBe(200)
      expect((await reset(first, 'Another-reset-password3')).ok).toBe(false)
      expect((await reset(second, 'Second-reset-password3')).status).toBe(200)

      const expired = await requestToken()
      await db
        .update(schema.verification)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(schema.verification.identifier, `reset-password:${expired}`))
      expect((await reset(expired, 'Expired-reset-password4')).ok).toBe(false)
      const [user] = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.email, testEmail))
      expect(user.emailVerified).toBe(false)
      const signin = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: 'Second-reset-password3',
        }),
      })
      expect(signin.ok).toBe(false)
    })

    it('restricts recovery redirects and protects token-bearing responses', async () => {
      await createVerifiedSession(testEmail, 'Reset User')
      const requestReset = (redirectTo: string) =>
        request('request-password-reset', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: testEmail, redirectTo }),
        })
      expect(
        (await requestReset('https://attacker.example/reset')).status,
      ).toBe(400)
      expect((await requestReset('/settings')).status).toBe(400)
      const resetRequest = await requestReset('/reset-password')
      expect(resetRequest.status).toBe(200)
      const link = emailMocks.messages
        .at(-1)
        ?.text.match(/https?:\/\/[^\s]+/)?.[0]
      if (!link) throw new Error('Reset email did not contain a link')
      const callback = await handleAuthRequest({
        request: new Request(link, { redirect: 'manual' }),
      })
      expect(callback.status).toBe(302)
      expect(callback.headers.get('cache-control')).toBe('no-store')
      expect(callback.headers.get('referrer-policy')).toBe('no-referrer')
      const target = new URL(callback.headers.get('location')!, baseURL)
      expect(target.pathname).toBe('/reset-password')
      const token = target.searchParams.get('token')
      expect(token).toBeTruthy()
      const tampered = new URL(link)
      tampered.searchParams.set('callbackURL', 'https://attacker.example/')
      const rejected = await handleAuthRequest({
        request: new Request(tampered, { redirect: 'manual' }),
      })
      expect(rejected.status).toBe(400)
      const duplicate = new URL(link)
      duplicate.searchParams.append('callbackURL', '/settings')
      expect(
        (
          await handleAuthRequest({
            request: new Request(duplicate, { redirect: 'manual' }),
          })
        ).status,
      ).toBe(400)
      const submission = await request('reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, newPassword: 'New-password-example2' }),
      })
      expect(submission.status).toBe(200)
      expect(submission.headers.get('cache-control')).toBe('no-store')
      expect(submission.headers.get('referrer-policy')).toBe('no-referrer')
    })

    it('allows verification email delivery to be retried after SMTP fails', async () => {
      emailMocks.sendMail.mockRejectedValueOnce(new Error('SMTP unavailable'))
      const signup = await request('sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Retry Verification',
          email: 'retry@example.test',
          password: testPassword,
        }),
      })
      expect(signup.status).toBe(200)
      expect(emailMocks.messages).toHaveLength(0)

      emailMocks.sendMail.mockRejectedValueOnce(new Error('SMTP unavailable'))
      const retryRequest = () =>
        request('send-verification-email', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: 'retry@example.test',
            callbackURL: '/',
          }),
        })
      const failedRetry = await retryRequest()
      expect(failedRetry.ok).toBe(false)

      const successfulRetry = await retryRequest()
      expect(successfulRetry.ok).toBe(true)
      expect(emailMocks.messages).toHaveLength(1)
      expect(emailMocks.messages[0]?.to).toBe('retry@example.test')
    })

    it('deletes the confirmed user, their auth data, and all their recipes', async () => {
      const ownerCookie = await createVerifiedSession(
        'delete-owner@example.test',
        'Delete Owner',
      )
      const otherCookie = await createVerifiedSession(
        'delete-survivor@example.test',
        'Surviving User',
      )
      const ownerSessionResponse = await request('get-session', {
        headers: { cookie: ownerCookie },
      })
      const otherSessionResponse = await request('get-session', {
        headers: { cookie: otherCookie },
      })
      const ownerSession = await ownerSessionResponse.json()
      const ownerId = ownerSession.user.id
      const otherId = (await otherSessionResponse.json()).user.id

      const secondSignIn = await request('sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'delete-owner@example.test',
          password: testPassword,
        }),
      })
      expect(secondSignIn.status).toBe(200)
      const secondOwnerCookie = cookieHeader(secondSignIn)

      await db.insert(schema.recipes).values([
        {
          id: 'f0ad6b0a-a003-40b5-b9a2-65a832f0be82',
          name: 'First private recipe',
          userId: ownerId,
        },
        {
          id: '4a580a99-03ea-4f66-87c5-f93b001df74f',
          name: 'Second private recipe',
          userId: ownerId,
        },
        {
          id: '722b646f-c7ae-4e16-a3db-27584b83edc3',
          name: 'Surviving recipe',
          userId: otherId,
        },
      ])
      await db.insert(schema.userAvatar).values({
        userId: ownerId,
        data: Buffer.from('avatar'),
        contentType: 'image/png',
      })
      await db.insert(schema.recipeImage).values({
        recipeId: 'f0ad6b0a-a003-40b5-b9a2-65a832f0be82',
        data: Buffer.from('recipe image'),
        contentType: 'image/png',
      })

      const staleDeletionRequest = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': 'previous-session',
        },
        body: JSON.stringify({
          confirmationEmail: 'delete-owner@example.test',
        }),
      })
      expect(staleDeletionRequest.status).toBe(401)

      const wrongEmail = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': ownerSession.session.id,
        },
        body: JSON.stringify({
          confirmationEmail: 'delete-survivor@example.test',
        }),
      })
      expect(wrongEmail.status).toBe(400)
      const tokenBypass = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': ownerSession.session.id,
        },
        body: JSON.stringify({
          confirmationEmail: 'delete-owner@example.test',
          token: 'a'.repeat(32),
        }),
      })
      expect(tokenBypass.status).toBe(400)
      expect(
        await db.select().from(schema.user).where(eq(schema.user.id, ownerId)),
      ).toHaveLength(1)

      const legacyCallback = await request(
        `delete-user/callback?token=${'a'.repeat(32)}&callbackURL=/`,
        { headers: { cookie: ownerCookie }, redirect: 'manual' },
      )
      expect(legacyCallback.status).toBe(410)

      emailMocks.messages.length = 0
      emailMocks.sendMail.mockImplementationOnce(async (message) => {
        expect(
          await db
            .select()
            .from(schema.user)
            .where(eq(schema.user.id, ownerId)),
        ).toHaveLength(0)
        emailMocks.messages.push(message)
        return { accepted: [message.to], rejected: [] }
      })
      const deletionRequest = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': ownerSession.session.id,
        },
        body: JSON.stringify({
          confirmationEmail: 'delete-owner@example.test',
        }),
      })
      expect(deletionRequest.status).toBe(200)
      expect(deletionRequest.headers.getSetCookie().length).toBeGreaterThan(0)
      await expect(deletionRequest.json()).resolves.toMatchObject({
        success: true,
        notificationSent: true,
      })
      expect(emailMocks.messages).toHaveLength(1)
      expect(emailMocks.messages[0]).toMatchObject({
        to: 'delete-owner@example.test',
        subject: 'Dein Cookbook-Konto wurde gelöscht',
      })
      expect(emailMocks.messages[0].text).toContain('endgültig gelöscht')
      expect(emailMocks.messages[0].text).not.toContain('http')
      const secondSession = await request('get-session', {
        headers: { cookie: secondOwnerCookie },
      })
      expect(await secondSession.json()).toBeNull()

      expect(
        await db
          .select()
          .from(schema.userAvatar)
          .where(eq(schema.userAvatar.userId, ownerId)),
      ).toHaveLength(0)

      expect(
        await db.select().from(schema.user).where(eq(schema.user.id, ownerId)),
      ).toHaveLength(0)
      expect(
        await db
          .select()
          .from(schema.account)
          .where(eq(schema.account.userId, ownerId)),
      ).toHaveLength(0)
      expect(
        await db
          .select()
          .from(schema.session)
          .where(eq(schema.session.userId, ownerId)),
      ).toHaveLength(0)
      expect(
        await db
          .select()
          .from(schema.recipes)
          .where(eq(schema.recipes.userId, ownerId)),
      ).toHaveLength(0)
      expect(
        await db
          .select()
          .from(schema.recipeImage)
          .where(
            eq(
              schema.recipeImage.recipeId,
              'f0ad6b0a-a003-40b5-b9a2-65a832f0be82',
            ),
          ),
      ).toHaveLength(0)
      expect(
        await db
          .select()
          .from(schema.recipes)
          .where(eq(schema.recipes.userId, otherId)),
      ).toMatchObject([
        {
          id: '722b646f-c7ae-4e16-a3db-27584b83edc3',
          name: 'Surviving recipe',
          userId: otherId,
        },
      ])
    })

    it('reports notification failure after deleting the account', async () => {
      const cookie = await createVerifiedSession(
        'failed-notification@example.test',
        'Notification Failure',
      )
      const sessionResponse = await request('get-session', {
        headers: { cookie },
      })
      const session = await sessionResponse.json()
      emailMocks.sendMail.mockRejectedValueOnce(new Error('SMTP unavailable'))
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      const response = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': session.session.id,
        },
        body: JSON.stringify({ confirmationEmail: session.user.email }),
      })
      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toMatchObject({
        success: true,
        notificationSent: false,
      })
      expect(log).toHaveBeenCalled()
      log.mockRestore()
      expect(
        await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.id, session.user.id)),
      ).toHaveLength(0)
    })

    it('requires a fresh session before direct deletion', async () => {
      const cookie = await createVerifiedSession(
        'old-session@example.test',
        'Old Session',
      )
      const sessionResponse = await request('get-session', {
        headers: { cookie },
      })
      const session = await sessionResponse.json()
      await db
        .update(schema.session)
        .set({ createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) })
        .where(eq(schema.session.id, session.session.id))
      emailMocks.messages.length = 0

      const response = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie,
          'content-type': 'application/json',
          'X-Cookbook-Session': session.session.id,
        },
        body: JSON.stringify({ confirmationEmail: session.user.email }),
      })
      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ code: 'SESSION_EXPIRED' })
      expect(emailMocks.messages).toHaveLength(0)
      expect(
        await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.id, session.user.id)),
      ).toHaveLength(1)
    })

    it('rejects social sign-in, callbacks, and account linking', async () => {
      const cookie = await createVerifiedSession(testEmail, 'Verified User')
      const originalAccounts = await db.select().from(schema.account)
      const originalSessions = await db.select().from(schema.session)

      for (const provider of ['google', 'microsoft', 'apple']) {
        const signin = await request('sign-in/social', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ provider, callbackURL: `${baseURL}/` }),
        })
        expect(signin.ok).toBe(false)
        expect(signin.headers.getSetCookie()).toHaveLength(0)

        const callback = await request(
          `callback/${provider}?state=invalid&code=invalid`,
          { redirect: 'manual' },
        )
        expect(callback.headers.getSetCookie()).toHaveLength(0)

        const link = await request('link-social', {
          method: 'POST',
          headers: { cookie, 'content-type': 'application/json' },
          body: JSON.stringify({ provider, callbackURL: `${baseURL}/` }),
        })
        expect(link.ok).toBe(false)
      }

      expect(await db.select().from(schema.account)).toEqual(originalAccounts)
      expect(await db.select().from(schema.session)).toEqual(originalSessions)
      expect(await db.select().from(schema.user)).toHaveLength(1)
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

    it('filters Electric shapes by session and rejects client-controlled filters', async () => {
      process.env.ELECTRIC_URL = 'http://electric.example.test'
      const ownerCookie = await createVerifiedSession(
        'shape-owner@example.test',
        'Shape Owner',
      )
      const otherCookie = await createVerifiedSession(
        'shape-other@example.test',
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

      const upstreamRequests: Array<URL> = []
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL) => {
          const url = new URL(
            input instanceof Request ? input.url : input.toString(),
          )
          upstreamRequests.push(url)
          return Promise.resolve(
            new Response('shape', {
              headers: {
                'content-encoding': 'gzip',
                'content-length': '5',
              },
            }),
          )
        }),
      )
      const clientQuery = 'table=users&where=user_id%3D%27attacker%27&offset=2'

      const ownerResponse = await proxyRecipes({
        request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`, {
          headers: {
            cookie: ownerCookie,
            'x-cookbook-session': ownerSession.session.id,
          },
        }),
      })
      expect(ownerResponse.status).toBe(200)
      expect(ownerResponse.headers.has('content-encoding')).toBe(false)
      expect(ownerResponse.headers.has('content-length')).toBe(false)

      const otherResponse = await proxyRecipes({
        request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`, {
          headers: {
            cookie: otherCookie,
            'x-cookbook-session': otherSession.session.id,
          },
        }),
      })
      expect(otherResponse.status).toBe(200)
      expect(upstreamRequests).toHaveLength(2)
      expect(upstreamRequests[0]?.searchParams.get('table')).toBe('recipes')
      expect(upstreamRequests[0]?.searchParams.get('where')).toBe(
        `user_id='${ownerSession.user.id}'`,
      )
      expect(upstreamRequests[0]?.searchParams.get('offset')).toBe('2')
      expect(upstreamRequests[1]?.searchParams.get('where')).toBe(
        `user_id='${otherSession.user.id}'`,
      )

      const staleResponse = await proxyRecipes({
        request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`, {
          headers: {
            cookie: otherCookie,
            'x-cookbook-session': ownerSession.session.id,
          },
        }),
      })
      expect(staleResponse.status).toBe(401)
      expect(staleResponse.headers.get('cache-control')).toBe('no-store')
      expect(upstreamRequests).toHaveLength(2)

      const anonymousResponse = await proxyRecipes({
        request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`),
      })
      expect(anonymousResponse.status).toBe(401)
      expect(upstreamRequests).toHaveLength(2)
    })
  },
)
