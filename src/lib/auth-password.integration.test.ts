import { hashPassword } from 'better-auth/crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { handleAuthRequest } from '@/routes/api.auth.$'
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

describe('Passwords and recovery integration', () => {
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
      expect(log).not.toHaveBeenCalledWith(expect.stringContaining('sensitive'))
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
    expect((await requestReset('https://attacker.example/reset')).status).toBe(
      400,
    )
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
})
