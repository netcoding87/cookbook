import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getRecipeSession } from '@/lib/auth'
import { safeFetch } from '@/lib/recipe-import/fetcher.server'
import { RecipeImportError } from '@/lib/recipe-import/model'
import { recipeImportRateLimiter } from '@/lib/recipe-import/rate-limit.server'
import { loadSharedRecipeImport } from '@/lib/recipe-import/share-source.server'
import { postRecipeImport } from './api.recipe-import'
import type * as FetcherModule from '@/lib/recipe-import/fetcher.server'

vi.mock('@/lib/auth', () => ({ getRecipeSession: vi.fn() }))
vi.mock('@/lib/recipe-import/share-source.server', () => ({
  loadSharedRecipeImport: vi.fn(),
}))
vi.mock('@/lib/recipe-import/fetcher.server', async (importOriginal) => ({
  ...(await importOriginal<typeof FetcherModule>()),
  safeFetch: vi.fn(),
}))

const origin = 'https://cookbook.example.com'
const shareToken = 'Q'.repeat(43)
const pageUrl = 'https://rezepte.example.com/suppe?geheim=1'
const imageUrl = 'https://img.example.com/suppe.jpg'

const recipePage = `<html><head><script type="application/ld+json">${JSON.stringify(
  {
    '@type': 'Recipe',
    name: 'Suppe',
    recipeIngredient: ['1 l Wasser'],
    recipeInstructions: [{ '@type': 'HowToStep', text: 'Kochen.' }],
    image: imageUrl,
  },
)}</script></head></html>`

function session(userId: string) {
  return { user: { id: userId }, session: { id: 'session' } } as Awaited<
    ReturnType<typeof getRecipeSession>
  >
}

function request(body: unknown) {
  return new Request('http://localhost/api/recipe-import', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function page(html: string, contentType = 'text/html; charset=utf-8') {
  return { url: pageUrl, contentType, body: Buffer.from(html) }
}

let warn: ReturnType<typeof vi.spyOn>
let error: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.stubEnv('BETTER_AUTH_URL', origin)
  vi.mocked(getRecipeSession).mockResolvedValue(session(randomUUID()))
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  error = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  const logged = JSON.stringify([...warn.mock.calls, ...error.mock.calls])
  expect(logged).not.toContain(shareToken)
  expect(logged).not.toContain('rezepte.example.com')
  vi.unstubAllEnvs()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toMatchObject({ code })
}

describe('POST /api/recipe-import', () => {
  it('rejects unauthenticated requests without fetching', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(null)
    const response = await postRecipeImport({
      request: request({ url: pageUrl }),
    })
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(safeFetch).not.toHaveBeenCalled()
  })

  it.each([
    { url: 'ftp://example.com/x' },
    { url: '' },
    { link: pageUrl },
    '{',
  ])('rejects invalid input %j', async (body) => {
    await expectError(
      await postRecipeImport({ request: request(body) }),
      400,
      'invalid-url',
    )
    expect(safeFetch).not.toHaveBeenCalled()
  })

  it('rejects requests beyond the rate limit without fetching', async () => {
    vi.spyOn(recipeImportRateLimiter, 'tryAcquire').mockReturnValue(false)
    await expectError(
      await postRecipeImport({ request: request({ url: pageUrl }) }),
      429,
      'rate-limited',
    )
    expect(safeFetch).not.toHaveBeenCalled()
    expect(loadSharedRecipeImport).not.toHaveBeenCalled()
  })

  it('imports a page with recipe data and its image', async () => {
    const jpeg = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#fff' },
    })
      .jpeg()
      .toBuffer()
    vi.mocked(safeFetch).mockImplementation((url) =>
      Promise.resolve(
        url === imageUrl
          ? { url, contentType: 'image/jpeg', body: jpeg }
          : page(recipePage),
      ),
    )

    const response = await postRecipeImport({
      request: request({ url: pageUrl }),
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = await response.json()
    expect(body.recipe).toMatchObject({
      name: 'Suppe',
      ingredients: [{ amount: '1', unit: '9', name: 'Wasser' }],
      preparations: '<ol><li>Kochen.</li></ol>',
      source: pageUrl,
    })
    expect(body.image.contentType).toBe('image/jpeg')
    expect(body.imageFailed).toBeUndefined()
  })

  it('reports a failed image without failing the import', async () => {
    vi.mocked(safeFetch).mockImplementation((url) =>
      url === imageUrl
        ? Promise.reject(new RecipeImportError('fetch-failed'))
        : Promise.resolve(page(recipePage)),
    )
    const body = await (
      await postRecipeImport({ request: request({ url: pageUrl }) })
    ).json()
    expect(body.recipe.name).toBe('Suppe')
    expect(body.image).toBeUndefined()
    expect(body.imageFailed).toBe(true)
  })

  it.each([
    ['the declared charset', 'text/html; charset=iso-8859-1', 'latin1'],
    ['UTF-8 for an unknown charset', 'text/html; charset=x-unknown', 'utf8'],
    ['UTF-8 and HTML without a content type', null, 'utf8'],
  ] as const)(
    'decodes a page with %s',
    async (_name, contentType, encoding) => {
      const html = recipePage
        .replace('"Suppe"', '"Kürbissuppe"')
        .replace(`,"image":"${imageUrl}"`, '')
      vi.mocked(safeFetch).mockResolvedValue({
        url: pageUrl,
        contentType,
        body: Buffer.from(html, encoding),
      })

      const body = await (
        await postRecipeImport({ request: request({ url: pageUrl }) })
      ).json()

      expect(body.recipe.name).toBe('Kürbissuppe')
      expect(body.image).toBeUndefined()
      expect(body.imageFailed).toBeUndefined()
      expect(safeFetch).toHaveBeenCalledOnce()
    },
  )

  it.each([
    ['without recipe data', page('<html><body>Kein Rezept</body></html>')],
    ['with a non-HTML response', page(recipePage, 'application/pdf')],
  ])('reports pages %s as unsupported', async (_name, result) => {
    vi.mocked(safeFetch).mockResolvedValue(result)
    await expectError(
      await postRecipeImport({ request: request({ url: pageUrl }) }),
      422,
      'unsupported',
    )
    expect(warn).toHaveBeenCalledWith(
      'Rezeptimport fehlgeschlagen: unsupported',
    )
  })

  it.each([
    ['fetch-failed', 502],
    ['blocked-address', 400],
  ] as const)('reports %s', async (code, status) => {
    vi.mocked(safeFetch).mockRejectedValue(new RecipeImportError(code))
    await expectError(
      await postRecipeImport({ request: request({ url: pageUrl }) }),
      status,
      code,
    )
  })

  it('reports unexpected failures without details', async () => {
    vi.mocked(safeFetch).mockRejectedValue(
      new Error(`connect failed for ${pageUrl}`),
    )
    await expectError(
      await postRecipeImport({ request: request({ url: pageUrl }) }),
      500,
      'unexpected',
    )
  })

  it('imports local share links from the database', async () => {
    vi.mocked(loadSharedRecipeImport).mockResolvedValue({
      recipe: { name: 'Geteilt', tags: ['Winter'], source: 'Buch' },
      image: null,
      imageFailed: false,
    })
    const response = await postRecipeImport({
      request: request({ url: `${origin}/share/${shareToken}` }),
    })
    expect(response.status).toBe(200)
    expect(loadSharedRecipeImport).toHaveBeenCalledWith(shareToken)
    expect(safeFetch).not.toHaveBeenCalled()
    const body = await response.json()
    expect(body.recipe).toMatchObject({
      name: 'Geteilt',
      tags: ['Winter'],
      source: 'Buch',
      rating: null,
    })
    expect(JSON.stringify(body)).not.toContain(shareToken)
  })

  it.each([
    ['unavailable', `${origin}/share/${shareToken}`],
    ['malformed', `${origin}/share/kurz`],
  ])('reports %s share links as unavailable', async (_name, url) => {
    vi.mocked(loadSharedRecipeImport).mockResolvedValue(null)
    await expectError(
      await postRecipeImport({ request: request({ url }) }),
      404,
      'share-unavailable',
    )
    expect(safeFetch).not.toHaveBeenCalled()
  })
})
