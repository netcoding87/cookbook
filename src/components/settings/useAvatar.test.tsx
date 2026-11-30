// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAvatar } from './useAvatar'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useAvatar', () => {
  it('loads, saves, refreshes, and removes the current user avatar', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(new Blob(['image']), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
    vi.stubGlobal('fetch', fetchMock)
    const createUrl = vi.fn(() => 'blob:avatar')
    const revokeUrl = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createUrl,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeUrl,
    })
    const { result, unmount } = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.url).toBeNull()
    const crop = new Blob(['crop'], { type: 'image/png' })
    await act(() => result.current.save(crop))
    await waitFor(() => expect(result.current.url).toBe('blob:avatar'))
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'PUT',
      headers: {
        'X-Cookbook-Session': 'session-one',
        'Content-Type': 'image/png',
      },
      body: crop,
      cache: 'no-store',
    })
    await act(() => result.current.remove())
    await waitFor(() => expect(result.current.url).toBeNull())
    expect(revokeUrl).toHaveBeenCalledWith('blob:avatar')
    unmount()
  })

  it('never displays a delayed response from an earlier session', async () => {
    let resolveOld: (response: Response) => void = () => {}
    const oldResponse = new Promise<Response>((resolve) => {
      resolveOld = resolve
    })
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(oldResponse)
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(
      ({ sessionId }) => useAvatar(sessionId),
      {
        initialProps: { sessionId: 'old-session' },
      },
    )
    rerender({ sessionId: 'new-session' })
    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(() => {
      resolveOld(new Response(new Blob(['old']), { status: 200 }))
    })
    expect(result.current.sessionId).toBe('new-session')
    expect(result.current.url).toBeNull()
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
    expect(fetchMock.mock.calls[1][1].headers).toEqual({
      'X-Cookbook-Session': 'new-session',
    })
  })

  it('reloads a saved avatar on a new mount', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(new Response(new Blob(['saved']), { status: 200 })),
        ),
    )
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:saved'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    })
    const first = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(first.result.current.url).toBe('blob:saved'))
    first.unmount()
    const second = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(second.result.current.url).toBe('blob:saved'))
  })

  it('aborts the avatar request when the session is disposed', () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Promise<Response>(() => {}),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { unmount } = renderHook(() => useAvatar('session-one'))
    unmount()
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
  })

  it('logs load failures and falls back without displaying an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(() => useAvatar('session-one'))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.url).toBeNull()
    expect(log).toHaveBeenCalledOnce()
  })
})
