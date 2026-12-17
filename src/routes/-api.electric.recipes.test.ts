import { HttpResponse, delay, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { proxyRecipes } from './api.electric.recipes'
import { getRecipeSession } from '@/lib/auth'
import { server } from '@/test/msw/server'

vi.mock('@/lib/auth', () => ({
  getRecipeSession: vi.fn(),
}))

const electricUrl = 'http://electric.example.test'

/** Answers the upstream Electric shape endpoint and records its requests. */
function serveElectric(respond: () => Response | Promise<Response | void>) {
  const requests: Array<Request> = []
  server.use(
    http.get(`${electricUrl}/v1/shape`, ({ request }) => {
      requests.push(request)
      return respond()
    }),
  )
  return requests
}

const testSession = {
  user: {
    id: 'test-user',
    name: 'Test User',
    email: 'user@example.test',
    emailVerified: true,
    image: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  session: {
    id: 'test-session',
    userId: 'test-user',
    token: 'test-token',
    expiresAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ipAddress: null,
    userAgent: null,
  },
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

describe('recipe shape proxy caching', () => {
  it('prevents unauthenticated responses from being cached', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(null)
    const response = await proxyRecipes({
      request: new Request('http://localhost/api/electric/recipes'),
    })

    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('does not cache upstream connection failures', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(testSession)
    vi.stubEnv('ELECTRIC_URL', electricUrl)
    serveElectric(() => HttpResponse.error())
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await proxyRecipes({
      request: new Request('http://localhost/api/electric/recipes'),
    })
    expect(response.status).toBe(502)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(log).toHaveBeenCalledOnce()
  })

  it('handles client cancellation without logging an upstream error', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(testSession)
    vi.stubEnv('ELECTRIC_URL', electricUrl)
    const controller = new AbortController()
    const request = new Request('http://localhost/api/electric/recipes', {
      signal: controller.signal,
    })
    const upstream = serveElectric(() => {
      controller.abort(new Error('aborted'))
      return delay('infinite')
    })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await proxyRecipes({ request })

    expect(upstream[0].signal.aborted).toBe(true)
    expect(response.status).toBe(499)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe('')
    expect(log).not.toHaveBeenCalled()
  })

  it.each([200, 409, 500])(
    'prevents upstream %i responses from being cached without changing protocol headers',
    async (status) => {
      vi.mocked(getRecipeSession).mockResolvedValue(testSession)
      vi.stubEnv('ELECTRIC_URL', electricUrl)
      const upstreamRequests = serveElectric(
        () =>
          new HttpResponse('shape', {
            status,
            headers: {
              'cache-control': 'public, max-age=604800',
              'electric-handle': 'test-handle',
              'content-encoding': 'gzip',
              'content-length': '5',
              'cdn-cache-control': 'public, max-age=60',
              'surrogate-control': 'max-age=60',
              'vercel-cdn-cache-control': 'public, max-age=60',
            },
          }),
      )

      const response = await proxyRecipes({
        request: new Request(
          'http://localhost/api/electric/recipes?offset=2&handle=old&cache-buster=retry&where=ignored',
        ),
      })

      expect(response.status).toBe(status)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(response.headers.get('electric-handle')).toBe('test-handle')
      expect(response.headers.has('content-encoding')).toBe(false)
      expect(response.headers.has('content-length')).toBe(false)
      expect(response.headers.has('cdn-cache-control')).toBe(false)
      expect(response.headers.has('surrogate-control')).toBe(false)
      expect(response.headers.has('vercel-cdn-cache-control')).toBe(false)
      const upstream = new URL(upstreamRequests[0].url)
      expect(upstream.searchParams.get('where')).toBe("user_id='test-user'")
      expect(upstream.searchParams.get('handle')).toBe('old')
      expect(upstream.searchParams.get('cache-buster')).toBe('retry')
      expect(upstream.searchParams.get('offset')).toBe('2')
    },
  )
})
