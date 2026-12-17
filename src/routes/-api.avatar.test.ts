import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAvatar, getAvatar, putAvatar } from './api.avatar'
import { db } from '@/db'
import { getRecipeSession } from '@/lib/auth'

vi.mock('@/lib/auth', () => ({ getRecipeSession: vi.fn() }))
vi.mock('@/db', () => ({
  db: { delete: vi.fn(), insert: vi.fn(), select: vi.fn() },
}))

const session = { user: { id: 'test-user' } } as Awaited<
  ReturnType<typeof getRecipeSession>
>

function avatarRequest(
  method: string,
  body?: BodyInit,
  headers: Record<string, string> = {},
) {
  return new Request('http://localhost/api/avatar', {
    body,
    duplex: 'half',
    headers,
    method,
  } as RequestInit)
}

function square(format: 'gif' | 'jpeg' | 'png' | 'webp', size = 32) {
  return sharp({
    create: { width: size, height: size, channels: 3, background: '#ff0000' },
  })
    .toFormat(format)
    .toBuffer()
}

async function expectRejected(response: Response, status: number) {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toHaveProperty('error')
  expect(db.insert).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.mocked(getRecipeSession).mockResolvedValue(session)
})

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

describe('avatar API validation', () => {
  it.each([
    ['GET', getAvatar],
    ['PUT', putAvatar],
    ['DELETE', deleteAvatar],
  ])('rejects an unauthenticated %s', async (method, handler) => {
    vi.mocked(getRecipeSession).mockResolvedValue(null)
    const response = await handler({ request: avatarRequest(method) })
    await expectRejected(response, 401)
    expect(db.select).not.toHaveBeenCalled()
    expect(db.delete).not.toHaveBeenCalled()
  })

  it('rejects an unsupported content type', async () => {
    const response = await putAvatar({
      request: avatarRequest('PUT', new Uint8Array(await square('gif')), {
        'content-type': 'image/gif',
      }),
    })
    await expectRejected(response, 415)
  })

  it('rejects a declared size above the limit before reading the body', async () => {
    const response = await putAvatar({
      request: avatarRequest('PUT', 'x', {
        'content-length': String(3 * 1024 * 1024),
        'content-type': 'image/png',
      }),
    })
    await expectRejected(response, 413)
  })

  it('stops reading a streamed body once it exceeds the limit', async () => {
    const chunk = new Uint8Array(512 * 1024)
    let sent = 0
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1
        if (sent > 10) controller.close()
        else controller.enqueue(chunk)
      },
    })
    const response = await putAvatar({
      request: avatarRequest('PUT', body, { 'content-type': 'image/png' }),
    })
    await expectRejected(response, 413)
    expect(sent).toBeLessThan(10)
  })

  it.each([
    ['a JPEG declared as PNG', () => square('jpeg'), 'image/png'],
    ['a WebP declared as JPEG', () => square('webp'), 'image/jpeg'],
    ['a GIF declared as PNG', () => square('gif'), 'image/png'],
    [
      'a non-square image',
      () =>
        sharp({
          create: { width: 32, height: 16, channels: 3, background: '#fff' },
        })
          .png()
          .toBuffer(),
      'image/png',
    ],
    ['an image above 512 pixels', () => square('png', 600), 'image/png'],
  ])('rejects %s', async (_name, image, type) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await putAvatar({
      request: avatarRequest('PUT', new Uint8Array(await image()), {
        'content-type': type,
      }),
    })
    await expectRejected(response, 400)
  })

  it('rejects bytes that are not an image', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await putAvatar({
      request: avatarRequest('PUT', 'kein Bild', {
        'content-type': 'image/png',
      }),
    })
    await expectRejected(response, 400)
    expect(warn).toHaveBeenCalledOnce()
  })
})
