import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import {
  accountDeletionEmailSubject,
  accountDeletionEmailText,
} from '@/lib/account-deletion-copy'
import * as schema from '@/db/schema'
import {
  cookieHeader,
  createVerifiedSession,
  request,
  testPassword,
} from '@/test/integration/auth'
import { emailMocks } from '@/test/integration/email'

describe('Account deletion integration', () => {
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
        await db.select().from(schema.user).where(eq(schema.user.id, ownerId)),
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
      subject: accountDeletionEmailSubject,
      text: accountDeletionEmailText,
    })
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
})
