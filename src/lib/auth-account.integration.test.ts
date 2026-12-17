import { readFile } from 'node:fs/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { db } from '@/db'
import { handleAuthRequest } from '@/routes/api.auth.$'
import { getPasswordAvailability } from '@/routes/api.account.password'
import * as schema from '@/db/schema'
import {
  baseURL,
  cookieHeader,
  createVerifiedSession,
  request,
  testEmail,
  testPassword,
} from '@/test/integration/auth'
import { emailMocks } from '@/test/integration/email'

describe('Account and sign-in integration', () => {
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
})
