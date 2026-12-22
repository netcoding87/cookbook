// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, delay, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/msw/server'
import { useAvatar } from './useAvatar'

afterEach(() => {
  vi.restoreAllMocks()
})

interface AvatarRequest {
  body: string | null
  headers: Headers
  method: string
  signal: AbortSignal
}

/** Serves `/api/avatar` from memory and records every request. */
function serveAvatar(initial: string | null = null) {
  let avatar = initial
  const requests: Array<AvatarRequest> = []
  server.use(
    http.all('*/api/avatar', async ({ request }) => {
      const body = request.method === 'PUT' ? await request.text() : null
      requests.push({
        body,
        headers: request.headers,
        method: request.method,
        signal: request.signal,
      })
      if (request.method === 'PUT') {
        avatar = body
        return new HttpResponse(null, { status: 204 })
      }
      if (request.method === 'DELETE') {
        avatar = null
        return new HttpResponse(null, { status: 204 })
      }
      return avatar
        ? new HttpResponse(avatar, { status: 200 })
        : new HttpResponse(null, { status: 404 })
    }),
  )
  return requests
}

function stubObjectUrls(url: string) {
  const createUrl = vi.fn(() => url)
  const revokeUrl = vi.fn()
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: createUrl,
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeUrl,
  })
  return { createUrl, revokeUrl }
}

describe('useAvatar', () => {
  it('loads, saves, refreshes, and removes the current user avatar', async () => {
    const requests = serveAvatar()
    const { revokeUrl } = stubObjectUrls('blob:avatar')
    const { result, unmount } = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.url).toBeNull()
    const crop = new Blob(['crop'], { type: 'image/png' })
    await act(() => result.current.save(crop))
    await waitFor(() => expect(result.current.url).toBe('blob:avatar'))
    const save = requests[1]
    expect(save.method).toBe('PUT')
    expect(save.headers.get('X-Cookbook-Session')).toBe('session-one')
    expect(save.headers.get('Content-Type')).toBe('image/png')
    expect(save.body).toBe('crop')
    await act(() => result.current.remove())
    await waitFor(() => expect(result.current.url).toBeNull())
    expect(requests.map(({ method }) => method)).toEqual([
      'GET',
      'PUT',
      'GET',
      'DELETE',
      'GET',
    ])
    expect(revokeUrl).toHaveBeenCalledWith('blob:avatar')
    unmount()
  })

  it('never displays a delayed response from an earlier session', async () => {
    let releaseOld: () => void = () => {}
    const oldResponse = new Promise<void>((resolve) => {
      releaseOld = resolve
    })
    const requests: Array<Request> = []
    server.use(
      http.get('*/api/avatar', async ({ request }) => {
        requests.push(request)
        if (request.headers.get('X-Cookbook-Session') === 'old-session') {
          await oldResponse
          return new HttpResponse(new Blob(['old']), { status: 200 })
        }
        return new HttpResponse(null, { status: 404 })
      }),
    )
    const { result, rerender } = renderHook(
      ({ sessionId }) => useAvatar(sessionId),
      { initialProps: { sessionId: 'old-session' } },
    )
    // The old request must be pending in the handler before the session changes.
    await waitFor(() => expect(requests).toHaveLength(1))
    rerender({ sessionId: 'new-session' })
    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(() => {
      releaseOld()
    })
    expect(result.current.sessionId).toBe('new-session')
    expect(result.current.url).toBeNull()
    expect(requests[0].signal.aborted).toBe(true)
    expect(requests[1].headers.get('X-Cookbook-Session')).toBe('new-session')
  })

  it('reloads a saved avatar on a new mount', async () => {
    serveAvatar('saved')
    stubObjectUrls('blob:saved')
    const first = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(first.result.current.url).toBe('blob:saved'))
    first.unmount()
    const second = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(second.result.current.url).toBe('blob:saved'))
  })

  it('aborts the avatar request when the session is disposed', async () => {
    const requests: Array<Request> = []
    server.use(
      http.get('*/api/avatar', ({ request }) => {
        requests.push(request)
        return delay('infinite')
      }),
    )
    const { unmount } = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(requests).toHaveLength(1))
    unmount()
    expect(requests[0].signal.aborted).toBe(true)
  })

  it('logs load failures and falls back without displaying an error', async () => {
    server.use(http.get('*/api/avatar', () => HttpResponse.error()))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.url).toBeNull()
    expect(log).toHaveBeenCalledOnce()
  })
})
