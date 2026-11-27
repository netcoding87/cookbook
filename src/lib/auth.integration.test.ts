import { generateKeyPairSync, sign as signBytes } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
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
process.env.GOOGLE_CLIENT_ID = 'google-test-client'
process.env.GOOGLE_CLIENT_SECRET = 'google-test-secret'
process.env.MICROSOFT_CLIENT_ID = 'microsoft-test-client'
process.env.MICROSOFT_CLIENT_SECRET = 'microsoft-test-secret'
process.env.APPLE_CLIENT_ID = 'apple-test-client'
process.env.APPLE_CLIENT_SECRET = 'apple-test-secret'

const [
  { db },
  { handleAuthRequest },
  { createRecipe, deleteRecipe },
  { proxyRecipes },
  { getAuthenticatedSession },
  schema,
  { eq },
] = await Promise.all([
  import('@/db'),
  import('../routes/api.auth.$'),
  import('../routes/api.recipes'),
  import('../routes/api.electric.recipes'),
  import('./auth'),
  import('@/db/schema'),
  import('drizzle-orm'),
])

const baseURL = process.env.BETTER_AUTH_URL
const testEmail = 'auth-flow@example.test'
const testPassword = 'Correct-horse-battery-staple1'
const googleKeys = generateKeyPairSync('rsa', { modulusLength: 2048 })
const googleJwk = {
  ...googleKeys.publicKey.export({ format: 'jwk' }),
  kid: 'test-key',
  alg: 'RS256',
  use: 'sig',
}

function signGoogleIdToken(nonce: string) {
  const issuedAt = Math.floor(Date.now() / 1000)
  const header = Buffer.from(
    JSON.stringify({ alg: 'RS256', kid: 'test-key', typ: 'JWT' }),
  ).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      iss: 'https://accounts.google.com',
      aud: 'google-test-client',
      sub: 'google-user',
      email: testEmail,
      email_verified: false,
      name: 'Unverified Provider',
      iat: issuedAt,
      exp: issuedAt + 300,
      nonce,
    }),
  ).toString('base64url')
  const signedContent = `${header}.${payload}`
  const signature = signBytes(
    'RSA-SHA256',
    Buffer.from(signedContent),
    googleKeys.privateKey,
  ).toString('base64url')
  return `${signedContent}.${signature}`
}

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
      const ownerId = (await ownerSessionResponse.json()).user.id
      const otherId = (await otherSessionResponse.json()).user.id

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

      const deletionRequest = await request('delete-user', {
        method: 'POST',
        headers: {
          cookie: ownerCookie,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ callbackURL: '/' }),
      })
      expect(deletionRequest.status).toBe(200)
      await expect(deletionRequest.json()).resolves.toMatchObject({
        success: true,
        message: 'Verification email sent',
      })

      const deletionLink = emailMocks.messages
        .at(-1)
        ?.text.match(/https?:\/\/[^\s]+/)?.[0]
      if (!deletionLink) {
        throw new Error('Deletion verification email did not contain a link')
      }
      const deletionCallback = await handleAuthRequest({
        request: new Request(deletionLink, {
          headers: { cookie: ownerCookie },
          redirect: 'manual',
        }),
      })
      expect([302, 303]).toContain(deletionCallback.status)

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

    it('does not link an unverified provider email to an existing account', async () => {
      await db.insert(schema.user).values({
        id: 'verified-local-user',
        name: 'Verified User',
        email: testEmail,
        emailVerified: true,
      })

      const socialSignin = await request('sign-in/social', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider: 'google',
          callbackURL: `${baseURL}/`,
        }),
      })
      expect(socialSignin.status).toBe(200)
      const authorizationUrl = new URL((await socialSignin.json()).url)
      const state = authorizationUrl.searchParams.get('state')
      const nonce = authorizationUrl.searchParams.get('nonce')
      if (!state) {
        throw new Error('Social sign-in did not provide state')
      }

      const idToken = signGoogleIdToken(nonce ?? '')
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL) => {
          const url = input instanceof Request ? input.url : input.toString()
          if (url === 'https://oauth2.googleapis.com/token') {
            return Promise.resolve(
              new Response(
                JSON.stringify({
                  access_token: 'test-access-token',
                  token_type: 'Bearer',
                  expires_in: 3600,
                  id_token: idToken,
                }),
                { headers: { 'content-type': 'application/json' } },
              ),
            )
          }
          if (url === 'https://www.googleapis.com/oauth2/v3/certs') {
            return Promise.resolve(
              new Response(JSON.stringify({ keys: [googleJwk] }), {
                headers: { 'content-type': 'application/json' },
              }),
            )
          }
          return Promise.resolve(
            new Response('Unexpected OAuth request', { status: 500 }),
          )
        }),
      )

      const callbackUrl = new URL(`${baseURL}/api/auth/callback/google`)
      callbackUrl.searchParams.set('state', state)
      callbackUrl.searchParams.set('code', 'test-authorization-code')
      const callback = await handleAuthRequest({
        request: new Request(callbackUrl, {
          headers: { cookie: cookieHeader(socialSignin) },
          redirect: 'manual',
        }),
      })

      expect([302, 303, 400]).toContain(callback.status)
      const linkedAccounts = await db
        .select()
        .from(schema.account)
        .where(eq(schema.account.providerId, 'google'))
      expect(linkedAccounts).toHaveLength(0)
      const users = await db.select().from(schema.user)
      expect(users).toHaveLength(1)
      expect(users[0]?.id).toBe('verified-local-user')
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
