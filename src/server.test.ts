import { afterEach, describe, expect, it, vi } from 'vitest'
import server from './server'
import type * as StartServer from '@tanstack/react-start/server'

const { handleRequest } = vi.hoisted(() => ({
  handleRequest: vi.fn(),
}))

vi.mock('@tanstack/react-start/server', async (importOriginal) => {
  const actual = await importOriginal<typeof StartServer>()
  return { ...actual, createStartHandler: () => handleRequest }
})

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

describe('server request cancellation', () => {
  it('handles the request abort reason without logging an error', async () => {
    const controller = new AbortController()
    const request = new Request('http://localhost/api/electric/recipes', {
      signal: controller.signal,
    })

    handleRequest.mockImplementation(
      () =>
        new Promise((_, reject) => {
          request.signal.addEventListener(
            'abort',
            () => reject(request.signal.reason),
            { once: true },
          )
        }),
    )
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = server.fetch(request)
    controller.abort(
      Object.assign(new Error('aborted'), { code: 'ECONNRESET' }),
    )

    const response = await result
    expect(response.status).toBe(499)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(log).not.toHaveBeenCalled()
  })

  it('does not hide other errors even if the request was aborted', async () => {
    const controller = new AbortController()
    const request = new Request('http://localhost/api/electric/recipes', {
      signal: controller.signal,
    })
    const failure = new Error('upstream failure')
    handleRequest.mockImplementation(() => {
      controller.abort()
      throw failure
    })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await server.fetch(request)

    expect(response.status).toBe(500)
    expect(log).toHaveBeenCalledWith(failure)
  })

  it('passes through successful responses', async () => {
    const expected = new Response('ok')
    handleRequest.mockResolvedValue(expected)

    const response = await server.fetch(new Request('http://localhost/'))

    expect(response).toBe(expected)
  })
})

describe('shared recipe response protection', () => {
  it.each([
    ['/share/token', 200],
    ['/share/invalid', 404],
    ['/api/shared-recipe?token=token', 200],
    ['/api/shared-recipe-image?token=token', 500],
  ])('protects %s with status %i', async (path, status) => {
    handleRequest.mockResolvedValue(
      new Response('body', {
        status,
        headers: {
          'Cache-Control': 'public, max-age=3600',
          'CDN-Cache-Control': 'max-age=3600',
          'Surrogate-Control': 'max-age=3600',
          'Vercel-CDN-Cache-Control': 'max-age=3600',
        },
      }),
    )
    const response = await server.fetch(new Request(`http://localhost${path}`))
    expect(response.status).toBe(status)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(response.headers.has('cdn-cache-control')).toBe(false)
    expect(response.headers.has('surrogate-control')).toBe(false)
    expect(response.headers.has('vercel-cdn-cache-control')).toBe(false)
  })

  it('does not expose share tokens when an unexpected error occurs', async () => {
    handleRequest.mockRejectedValue(new Error('secret-token'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await server.fetch(
      new Request('http://localhost/share/secret-token'),
    )
    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).not.toContain('secret-token')
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret-token')
  })
})
