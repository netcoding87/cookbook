import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { deleteAvatar, getAvatar, putAvatar } from '@/routes/api.avatar'
import * as schema from '@/db/schema'
import {
  baseURL,
  createVerifiedSession,
  request,
  testEmail,
} from '@/test/integration/auth'
import { emailMocks } from '@/test/integration/email'

describe('Avatar API integration', () => {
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
      (await getAvatar({ request: avatarRequest('GET', otherCookie) })).status,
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
})
