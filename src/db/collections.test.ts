// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRecipeScope } from './collections'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('session recipe scopes', () => {
  it('maps structured recipe fields from an authenticated shape', async () => {
    const id = '98bfbf4a-5d4a-4771-8dce-e68f949c688f'
    const ingredients = [
      { name: 'Mehl', amount: '½', unit: '7' },
      { name: 'Salz', amount: null, unit: null },
    ]
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              key: `"recipes"/"${id}"`,
              value: {
                id,
                name: 'Suppe',
                tags: JSON.stringify([]),
                ingredients: JSON.stringify(ingredients),
                preparation_time: 'über Nacht',
                revision: '1',
                has_image: 'false',
              },
              headers: { operation: 'insert' },
            },
            { headers: { control: 'up-to-date' } },
          ]),
          {
            headers: {
              'content-type': 'application/json',
              'electric-handle': 'test-handle',
              'electric-offset': '0_0',
              'electric-schema': JSON.stringify({
                id: { type: 'uuid' },
                name: { type: 'text' },
                tags: { type: 'jsonb' },
                ingredients: { type: 'jsonb' },
                preparation_time: { type: 'text' },
                revision: { type: 'int4' },
                has_image: { type: 'bool' },
              }),
              'electric-up-to-date': 'true',
            },
          },
        ),
      )
      .mockImplementation(
        () =>
          new Promise<Response>(() => {
            // The live request remains open until the test disposes the scope.
          }),
      )
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('test-session')
    await scope.collection.preload()

    expect(
      new Headers(fetchMock.mock.calls[0][1]?.headers).get(
        'x-cookbook-session',
      ),
    ).toBe('test-session')
    expect(scope.collection.get(id)).toMatchObject({
      name: 'Suppe',
      tags: [],
      ingredients,
      preparationTime: 'über Nacht',
      revision: 1,
      hasImage: false,
    })
    await scope.dispose()
  })

  it('uses separate uncached shapes and aborts a disposed stream', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: input.toString(), init })
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }),
    )
    const first = createRecipeScope('session-a')
    const second = createRecipeScope('session-b')
    const firstReady = first.collection.preload()
    const secondReady = second.collection.preload()
    await vi.waitFor(() => expect(calls).toHaveLength(2))

    const firstUrl = new URL(calls[0].url)
    const secondUrl = new URL(calls[1].url)
    expect(firstUrl.searchParams.get('scope')).not.toBe(
      secondUrl.searchParams.get('scope'),
    )
    expect(calls[0].init?.cache).toBe('no-store')
    expect(new Headers(calls[0].init?.headers).get('x-cookbook-session')).toBe(
      'session-a',
    )
    expect(new Headers(calls[1].init?.headers).get('x-cookbook-session')).toBe(
      'session-b',
    )

    await first.dispose()
    expect(calls[0].init?.signal?.aborted).toBe(true)
    expect(calls[1].init?.signal?.aborted).toBe(false)
    await second.dispose()
    await Promise.all([firstReady, secondReady])
  })

  it('rejects a mutation that completes after its session was disposed', async () => {
    let finishRequest: ((response: Response) => void) | undefined
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Promise<Response>((resolve) => {
          finishRequest = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('session-a')
    const transaction = scope.collection.insert({
      id: '98bfbf4a-5d4a-4771-8dce-e68f949c688f',
      name: 'Test recipe',
    })
    const persistence = transaction.isPersisted.promise
    const rejection = expect(persistence).rejects.toThrow(
      'Die Sitzung wurde beendet.',
    )
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())

    const init = fetchMock.mock.calls[0][1]
    expect(new Headers(init?.headers).get('x-cookbook-session')).toBe(
      'session-a',
    )
    await scope.dispose()
    expect(init?.signal?.aborted).toBe(true)
    if (!finishRequest) throw new Error('Mutation request did not start')
    finishRequest(Response.json({ txid: 42 }))
    await rejection
  })

  it('does not apply a delayed shape response after its session is disposed', async () => {
    let finishRequest: ((response: Response) => void) | undefined
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finishRequest = resolve
          }),
      ),
    )
    const oldScope = createRecipeScope('session-a')
    const nextScope = createRecipeScope('session-b')
    const ready = oldScope.collection.preload()
    await vi.waitFor(() => expect(finishRequest).toBeDefined())
    await oldScope.dispose()
    if (!finishRequest) throw new Error('Shape request did not start')
    finishRequest(
      new Response(
        JSON.stringify([
          {
            key: '"recipes"/"98bfbf4a-5d4a-4771-8dce-e68f949c688f"',
            value: {
              id: '98bfbf4a-5d4a-4771-8dce-e68f949c688f',
              name: 'Previous session recipe',
            },
            headers: { operation: 'insert' },
          },
          { headers: { control: 'up-to-date' } },
        ]),
        {
          headers: {
            'content-type': 'application/json',
            'electric-handle': 'old-handle',
            'electric-offset': '0_0',
            'electric-schema': '{"id":{"type":"uuid"},"name":{"type":"text"}}',
            'electric-up-to-date': 'true',
          },
        },
      ),
    )
    await ready
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(oldScope.collection.size).toBe(0)
    expect(oldScope.getSyncStatus()).toEqual({ failed: false, synced: false })
    expect(nextScope.collection.size).toBe(0)
    await nextScope.dispose()
  })

  it('tracks a confirmed synchronization and clears a failure only after the stream recovers', async () => {
    let recover: ((response: Response) => void) | undefined
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('unavailable', { status: 401 }))
      .mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            recover = resolve
          }),
      )
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const scope = createRecipeScope('session-a')
    expect(scope.getSyncStatus()).toEqual({ failed: false, synced: false })
    const ready = scope.collection.preload()

    await vi.waitFor(() =>
      expect(scope.getSyncStatus()).toEqual({ failed: true, synced: false }),
    )
    const nextScope = createRecipeScope('session-b')
    expect(nextScope.getSyncStatus()).toEqual({ failed: false, synced: false })
    await nextScope.dispose()
    await vi.waitFor(() => expect(recover).toBeDefined(), { timeout: 10000 })
    if (!recover) throw new Error('Retry did not start')
    recover(
      new Response(JSON.stringify([{ headers: { control: 'up-to-date' } }]), {
        headers: {
          'content-type': 'application/json',
          'electric-handle': 'test-handle',
          'electric-offset': '0_0',
          'electric-schema': '{}',
          'electric-up-to-date': 'true',
        },
      }),
    )
    await vi.waitFor(() =>
      expect(scope.getSyncStatus()).toEqual({ failed: false, synced: true }),
    )
    await scope.dispose()
    await ready
  })

  it('rolls back failed saves so the shared collection keeps its synchronized state', async () => {
    const id = '98bfbf4a-5d4a-4771-8dce-e68f949c688f'
    const newId = 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82'
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input.toString(), window.location.origin)
        if (url.pathname === '/api/recipes')
          return Promise.resolve(
            Response.json(
              { error: 'Speichern fehlgeschlagen.' },
              { status: 500 },
            ),
          )
        if (url.searchParams.get('offset') === '-1')
          return Promise.resolve(
            new Response(
              JSON.stringify([
                {
                  key: `"recipes"/"${id}"`,
                  value: { id, name: 'Suppe', revision: '1' },
                  headers: { operation: 'insert' },
                },
                { headers: { control: 'up-to-date' } },
              ]),
              {
                headers: {
                  'content-type': 'application/json',
                  'electric-handle': 'test-handle',
                  'electric-offset': '0_0',
                  'electric-schema': JSON.stringify({
                    id: { type: 'uuid' },
                    name: { type: 'text' },
                    revision: { type: 'int4' },
                  }),
                  'electric-up-to-date': 'true',
                },
              },
            ),
          )
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }),
    )
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()

    await expect(
      scope.updateRecipe({ id, name: 'Geänderte Suppe' }, 1, {
        action: 'keep',
      }),
    ).rejects.toThrow('Speichern fehlgeschlagen.')
    await expect(
      scope.createRecipe(
        { id: newId, name: 'Neues Rezept' },
        { action: 'keep' },
      ),
    ).rejects.toThrow('Speichern fehlgeschlagen.')

    expect(scope.collection.get(id)).toMatchObject({
      name: 'Suppe',
      revision: 1,
    })
    expect(scope.collection.has(newId)).toBe(false)
    expect(scope.collection.size).toBe(1)
    await scope.dispose()
  })

  it('keeps synchronized recipes without subscribers until the scope is disposed', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ headers: { control: 'up-to-date' } }]), {
          headers: {
            'content-type': 'application/json',
            'electric-handle': 'test-handle',
            'electric-offset': '0_0',
            'electric-schema': '{}',
            'electric-up-to-date': 'true',
          },
        }),
      )
      .mockImplementation(
        () =>
          new Promise<Response>(() => {
            // The live request remains open until the test disposes the scope.
          }),
      )
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()
    vi.useFakeTimers()
    try {
      scope.collection.subscribeChanges(() => {}).unsubscribe()
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000)

      expect(scope.collection.status).toBe('ready')
      const initialRequests = fetchMock.mock.calls.filter(
        ([input]) =>
          new URL(input.toString()).searchParams.get('offset') === '-1',
      )
      expect(initialRequests).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }

    await scope.dispose()
    expect(scope.collection.status).toBe('cleaned-up')
  })

  it('marks a successful empty synchronization as confirmed', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ headers: { control: 'up-to-date' } }]), {
          headers: {
            'content-type': 'application/json',
            'electric-handle': 'test-handle',
            'electric-offset': '0_0',
            'electric-schema': '{}',
            'electric-up-to-date': 'true',
          },
        }),
      )
      .mockImplementation(
        () =>
          new Promise<Response>(() => {
            // The live request remains open until the test disposes the scope.
          }),
      )
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()

    expect(scope.collection.size).toBe(0)
    expect(scope.getSyncStatus()).toEqual({ failed: false, synced: true })
    await scope.dispose()
  })

  it('rejects new mutations and sharing changes while synchronization is failing', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('unavailable', { status: 401 }))
      .mockImplementation(
        () =>
          new Promise<Response>(() => {
            // The retry request remains open until the test disposes the scope.
          }),
      )
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const scope = createRecipeScope('session-a')
    const ready = scope.collection.preload()
    await vi.waitFor(() => expect(scope.getSyncStatus().failed).toBe(true))
    const mutationCalls = fetchMock.mock.calls.length

    const transaction = scope.collection.insert({
      id: '98bfbf4a-5d4a-4771-8dce-e68f949c688f',
      name: 'Blocked recipe',
    })
    await expect(transaction.isPersisted.promise).rejects.toThrow(
      'Rezepte werden gerade nicht synchronisiert.',
    )
    expect(scope.collection.size).toBe(0)
    await expect(
      scope.setRecipeShare('98bfbf4a-5d4a-4771-8dce-e68f949c688f', true),
    ).rejects.toThrow('Rezepte werden gerade nicht synchronisiert.')
    await expect(
      scope.importRecipe('https://example.com/rezept'),
    ).rejects.toThrow('Rezepte werden gerade nicht synchronisiert.')
    await expect(
      scope.importRecipePhoto(new Blob(['photo'], { type: 'image/jpeg' })),
    ).rejects.toThrow('Rezepte werden gerade nicht synchronisiert.')
    expect(fetchMock.mock.calls.length).toBe(mutationCalls)
    await scope.dispose()
    await ready
  })

  it('lets Electric refetch a 409 without showing a synchronization error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('conflict', {
          status: 409,
          headers: { 'electric-handle': 'replacement-handle' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ headers: { control: 'up-to-date' } }]), {
          headers: {
            'content-type': 'application/json',
            'electric-handle': 'replacement-handle',
            'electric-offset': '0_0',
            'electric-schema': '{}',
            'electric-up-to-date': 'true',
          },
        }),
      )
      .mockImplementation(
        () =>
          new Promise<Response>(() => {
            // The live request remains open until the test disposes the scope.
          }),
      )
    vi.stubGlobal('fetch', fetchMock)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(
      new URL(fetchMock.mock.calls[1][0]).searchParams.has('cache-buster'),
    ).toBe(true)
    expect(scope.getSyncStatus().failed).toBe(false)
    expect(log).not.toHaveBeenCalled()
    await scope.dispose()
  })

  it('imports a recipe through the authenticated import API', async () => {
    const recipe = {
      name: 'Suppe',
      subtitle: null,
      tags: [],
      category: null,
      rating: null,
      difficulty: null,
      servings: null,
      preparationTime: null,
      cookingTime: null,
      restTime: null,
      ingredients: [],
      preparations: null,
      source: 'https://example.com/rezept',
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ recipe, imageFailed: true })),
      )
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('session-a')

    await expect(
      scope.importRecipe('https://example.com/rezept'),
    ).resolves.toEqual({ recipe, imageFailed: true })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/recipe-import')
    expect(init).toMatchObject({
      method: 'POST',
      cache: 'no-store',
      headers: { 'X-Cookbook-Session': 'session-a' },
      body: JSON.stringify({ url: 'https://example.com/rezept' }),
    })
    await scope.dispose()
  })

  it.each([
    [
      'a reported failure',
      new Response(JSON.stringify({ code: 'unsupported', error: 'x' }), {
        status: 422,
      }),
      'Auf dieser Seite wurde kein Rezept gefunden, das importiert werden kann.',
    ],
    [
      'an unreadable failure',
      new Response('kaputt', { status: 500 }),
      'Das Rezept konnte nicht importiert werden.',
    ],
    [
      'an invalid success response',
      new Response(JSON.stringify({ recipe: { name: '' } })),
      'Das Rezept konnte nicht importiert werden.',
    ],
  ])('maps %s to an import error', async (_name, response, message) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
    const scope = createRecipeScope('session-a')
    await expect(scope.importRecipe('https://example.com/x')).rejects.toThrow(
      message,
    )
    await scope.dispose()
  })

  it('sends a photo import as multipart form data', async () => {
    const recipe = {
      name: 'Apfelkuchen',
      subtitle: null,
      tags: [],
      category: null,
      rating: null,
      difficulty: null,
      servings: null,
      preparationTime: null,
      cookingTime: null,
      restTime: null,
      ingredients: [],
      preparations: null,
      source: null,
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ recipe })))
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('session-a')
    const photo = new Blob(['photo'], { type: 'image/jpeg' })

    await expect(scope.importRecipePhoto(photo)).resolves.toEqual({ recipe })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/recipe-photo-import')
    expect(init).toMatchObject({
      method: 'POST',
      cache: 'no-store',
      headers: { 'X-Cookbook-Session': 'session-a' },
    })
    expect(init.headers).not.toHaveProperty('Content-Type')
    const body = init.body as FormData
    expect(body.getAll('photo')).toHaveLength(1)
    expect((body.get('photo') as File).name).toBe('photo.jpg')
    await scope.dispose()
  })

  it('cancels an import with its own signal', async () => {
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const scope = createRecipeScope('session-a')
    const controller = new AbortController()
    const running = scope.importRecipePhoto(new Blob(['x']), controller.signal)
    controller.abort()

    await expect(running).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
    await scope.dispose()
  })

  it('ignores a response that arrives after cancelling', async () => {
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        controller.abort()
        return Promise.resolve(
          new Response(JSON.stringify({ recipe: { name: 'Spät' } })),
        )
      }),
    )
    const scope = createRecipeScope('session-a')

    await expect(
      scope.importRecipe('https://example.com/rezept', controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' })
    await scope.dispose()
  })

  it.each([
    ['no-recipe', 422, 'Auf dem Foto wurde kein Rezept erkannt.'],
    [
      'recognition-unavailable',
      502,
      'Die Rezepterkennung ist gerade nicht verfügbar. Bitte versuche es später erneut.',
    ],
    [
      'invalid-image',
      400,
      'Dieses Foto kann nicht verwendet werden. Bitte wähle ein anderes Foto.',
    ],
  ])('reports the photo import failure %s', async (code, status, message) => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ code, error: 'x' }), { status }),
        ),
    )
    const scope = createRecipeScope('session-a')
    await expect(scope.importRecipePhoto(new Blob(['x']))).rejects.toThrow(
      message,
    )
    await scope.dispose()
  })
})
