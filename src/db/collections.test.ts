// @vitest-environment jsdom
import { CollectionPreloadAbortedError } from '@tanstack/react-db'
import { HttpResponse, delay, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { recordFetchCalls } from '@/test/fetch-calls'
import { createTestRecipeScope } from '@/test/recipes'
import { server } from '@/test/msw/server'
import { stubNodeFormData } from '@/test/node-form-data'
import { RecipeSyncPendingError, createRecipeScope } from './collections'
import type { RecipeScope } from './collections'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const recipeId = '98bfbf4a-5d4a-4771-8dce-e68f949c688f'

type ShapeAnswer = () => Response | Promise<Response | void>

/**
 * Starts the initial synchronization of a scope that is disposed before it
 * becomes ready. Cleaning the collection up rejects such a pending preload.
 */
function abandonedPreload(scope: RecipeScope) {
  return expect(scope.collection.preload()).rejects.toBeInstanceOf(
    CollectionPreloadAbortedError,
  )
}

/** An Electric shape response with the given rows and column types. */
function shapeResponse(
  rows: Array<Record<string, unknown>> = [],
  schema: Record<string, { type: string }> = {},
  handle = 'test-handle',
) {
  return HttpResponse.json(
    [
      ...rows.map((value) => ({
        key: `"recipes"/"${String(value.id)}"`,
        value,
        headers: { operation: 'insert' },
      })),
      { headers: { control: 'up-to-date' } },
    ],
    {
      headers: {
        // Live responses carry a cursor; ElectricSQL rejects them without one.
        'electric-cursor': '1',
        'electric-handle': handle,
        'electric-offset': '0_0',
        'electric-schema': JSON.stringify(schema),
        'electric-up-to-date': 'true',
      },
    },
  )
}

/**
 * Answers the recipe shape stream with the given answers in order. Once
 * they are used up, the live request stays open until its scope aborts it.
 */
function serveShape(...answers: Array<ShapeAnswer>) {
  const requests: Array<Request> = []
  server.use(
    http.get('*/api/electric/recipes', ({ request }) => {
      requests.push(request)
      const answer = answers.shift()
      return answer ? answer() : delay('infinite')
    }),
  )
  return requests
}

/** Answers a recipe API endpoint and records its requests. */
function serveApi(
  method: 'post' | 'put',
  path: string,
  answer: (request: Request) => Response | Promise<Response | void>,
) {
  const requests: Array<Request> = []
  server.use(
    http[method](`*${path}`, ({ request }) => {
      requests.push(request.clone())
      return answer(request)
    }),
  )
  return requests
}

const importedRecipe = {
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
}

describe('session recipe scopes', () => {
  it('maps structured recipe fields from an authenticated shape', async () => {
    const ingredients = [
      { name: 'Mehl', amount: '½', unit: '7' },
      { name: 'Salz', amount: null, unit: null },
    ]
    const requests = serveShape(() =>
      shapeResponse(
        [
          {
            id: recipeId,
            name: 'Suppe',
            tags: JSON.stringify([]),
            ingredients: JSON.stringify(ingredients),
            preparation_time: 'über Nacht',
            revision: '1',
            has_image: 'false',
          },
        ],
        {
          id: { type: 'uuid' },
          name: { type: 'text' },
          tags: { type: 'jsonb' },
          ingredients: { type: 'jsonb' },
          preparation_time: { type: 'text' },
          revision: { type: 'int4' },
          has_image: { type: 'bool' },
        },
      ),
    )
    const scope = createRecipeScope('test-session')
    await scope.collection.preload()

    expect(requests[0].headers.get('x-cookbook-session')).toBe('test-session')
    expect(scope.collection.get(recipeId)).toMatchObject({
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
    const requests = serveShape()
    const fetchCalls = recordFetchCalls()
    const first = createRecipeScope('session-a')
    const second = createRecipeScope('session-b')
    const firstReady = abandonedPreload(first)
    const secondReady = abandonedPreload(second)
    await vi.waitFor(() => expect(requests).toHaveLength(2))

    const [firstRequest, secondRequest] = requests
    expect(new URL(firstRequest.url).searchParams.get('scope')).not.toBe(
      new URL(secondRequest.url).searchParams.get('scope'),
    )
    expect(fetchCalls('/api/electric/recipes')).toEqual([
      expect.objectContaining({ cache: 'no-store' }),
      expect.objectContaining({ cache: 'no-store' }),
    ])
    expect(firstRequest.headers.get('x-cookbook-session')).toBe('session-a')
    expect(secondRequest.headers.get('x-cookbook-session')).toBe('session-b')

    await first.dispose()
    expect(firstRequest.signal.aborted).toBe(true)
    expect(secondRequest.signal.aborted).toBe(false)
    await second.dispose()
    await Promise.all([firstReady, secondReady])
  })

  it('rejects a running mutation when its session is disposed', async () => {
    serveShape()
    let finishRequest: () => void = () => {}
    const finished = new Promise<void>((resolve) => {
      finishRequest = resolve
    })
    const requests: Array<Request> = []
    server.use(
      http.post('*/api/recipes', async ({ request }) => {
        requests.push(request)
        await finished
        return HttpResponse.json({ txid: 42 })
      }),
    )
    const scope = createRecipeScope('session-a')
    const transaction = scope.collection.insert({
      id: recipeId,
      name: 'Test recipe',
    })
    // Disposing aborts the request, so the late answer is never applied.
    const rejection = expect(transaction.isPersisted.promise).rejects.toThrow()
    await vi.waitFor(() => expect(requests).toHaveLength(1))

    expect(requests[0].headers.get('x-cookbook-session')).toBe('session-a')
    await scope.dispose()
    expect(requests[0].signal.aborted).toBe(true)
    finishRequest()
    await rejection
  })

  it('does not apply a delayed shape response after its session is disposed', async () => {
    let finishRequest: () => void = () => {}
    const finished = new Promise<void>((resolve) => {
      finishRequest = resolve
    })
    const requests = serveShape(async () => {
      await finished
      return shapeResponse(
        [{ id: recipeId, name: 'Previous session recipe' }],
        { id: { type: 'uuid' }, name: { type: 'text' } },
        'old-handle',
      )
    })
    const oldScope = createRecipeScope('session-a')
    const nextScope = createRecipeScope('session-b')
    const ready = abandonedPreload(oldScope)
    await vi.waitFor(() => expect(requests).toHaveLength(1))
    await oldScope.dispose()
    finishRequest()
    await ready
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(oldScope.collection.size).toBe(0)
    expect(oldScope.getSyncStatus()).toEqual({ failed: false, synced: false })
    expect(nextScope.collection.size).toBe(0)
    await nextScope.dispose()
  })

  it('tracks a confirmed synchronization and clears a failure only after the stream recovers', async () => {
    let recover: () => void = () => {}
    const recovered = new Promise<void>((resolve) => {
      recover = resolve
    })
    const requests = serveShape(
      () => new HttpResponse('unavailable', { status: 401 }),
      async () => {
        await recovered
        return shapeResponse()
      },
    )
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
    await vi.waitFor(() => expect(requests).toHaveLength(2), {
      timeout: 10_000,
    })
    recover()
    await vi.waitFor(() =>
      expect(scope.getSyncStatus()).toEqual({ failed: false, synced: true }),
    )
    await scope.dispose()
    await ready
  })

  it('rolls back failed saves so the shared collection keeps its synchronized state', async () => {
    const newId = 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82'
    serveShape(() =>
      shapeResponse([{ id: recipeId, name: 'Suppe', revision: '1' }], {
        id: { type: 'uuid' },
        name: { type: 'text' },
        revision: { type: 'int4' },
      }),
    )
    const failure = () =>
      HttpResponse.json({ error: 'Speichern fehlgeschlagen.' }, { status: 500 })
    serveApi('post', '/api/recipes', failure)
    serveApi('put', '/api/recipes', failure)
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()

    await expect(
      scope.updateRecipe({ id: recipeId, name: 'Geänderte Suppe' }, 1, {
        action: 'keep',
      }),
    ).rejects.toThrow('Speichern fehlgeschlagen.')
    await expect(
      scope.createRecipe(
        { id: newId, name: 'Neues Rezept' },
        { action: 'keep' },
      ),
    ).rejects.toThrow('Speichern fehlgeschlagen.')

    expect(scope.collection.get(recipeId)).toMatchObject({
      name: 'Suppe',
      revision: 1,
    })
    expect(scope.collection.has(newId)).toBe(false)
    expect(scope.collection.size).toBe(1)
    await scope.dispose()
  })

  it('keeps synchronized recipes without subscribers until the scope is disposed', async () => {
    const requests = serveShape(() => shapeResponse())
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()
    vi.useFakeTimers()
    try {
      scope.collection.subscribeChanges(() => {}).unsubscribe()
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000)

      expect(scope.collection.status).toBe('ready')
      const initialRequests = requests.filter(
        ({ url }) => new URL(url).searchParams.get('offset') === '-1',
      )
      expect(initialRequests).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }

    await scope.dispose()
    expect(scope.collection.status).toBe('cleaned-up')
  })

  it('marks a successful empty synchronization as confirmed', async () => {
    serveShape(() => shapeResponse())
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()

    expect(scope.collection.size).toBe(0)
    expect(scope.getSyncStatus()).toEqual({ failed: false, synced: true })
    await scope.dispose()
  })

  it('rejects new mutations and sharing changes while synchronization is failing', async () => {
    // Only the shape stream is served: a mutation request that slipped
    // through would fail the test as an unmocked request.
    serveShape(() => new HttpResponse('unavailable', { status: 401 }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const scope = createRecipeScope('session-a')
    const ready = abandonedPreload(scope)
    await vi.waitFor(() => expect(scope.getSyncStatus().failed).toBe(true))

    const transaction = scope.collection.insert({
      id: recipeId,
      name: 'Blocked recipe',
    })
    await expect(transaction.isPersisted.promise).rejects.toThrow(
      'Rezepte werden gerade nicht synchronisiert.',
    )
    expect(scope.collection.size).toBe(0)
    await expect(scope.setRecipeShare(recipeId, true)).rejects.toThrow(
      'Rezepte werden gerade nicht synchronisiert.',
    )
    await expect(
      scope.importRecipe('https://example.com/rezept'),
    ).rejects.toThrow('Rezepte werden gerade nicht synchronisiert.')
    await expect(
      scope.importRecipePhoto(new Blob(['photo'], { type: 'image/jpeg' })),
    ).rejects.toThrow('Rezepte werden gerade nicht synchronisiert.')
    await scope.dispose()
    await ready
  })

  it.each([
    ['a network error', () => HttpResponse.error()],
    ['a server error', () => new HttpResponse('unavailable', { status: 502 })],
  ])(
    'reports an unreachable synchronization service after %s and recovers',
    async (_name, failure) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      let recover: () => void = () => {}
      const recovered = new Promise<void>((resolve) => {
        recover = resolve
      })
      serveShape(
        () =>
          shapeResponse([{ id: recipeId, name: 'Suppe' }], {
            id: { type: 'uuid' },
            name: { type: 'text' },
          }),
        failure,
        async () => {
          await recovered
          return shapeResponse()
        },
      )
      const scope = createRecipeScope('session-a')
      await scope.collection.preload()

      await vi.waitFor(() =>
        expect(scope.getSyncStatus()).toEqual({ failed: true, synced: true }),
      )
      expect(scope.collection.get(recipeId)).toMatchObject({ name: 'Suppe' })
      await expect(scope.setRecipeShare(recipeId, true)).rejects.toThrow(
        'Rezepte werden gerade nicht synchronisiert.',
      )

      recover()
      await vi.waitFor(
        () =>
          expect(scope.getSyncStatus()).toEqual({
            failed: false,
            synced: true,
          }),
        { timeout: 5_000 },
      )
      await scope.dispose()
    },
  )

  it('logs an outage once while the stream keeps retrying', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failure = () => new HttpResponse('unavailable', { status: 503 })
    const requests = serveShape(failure, failure, failure)
    const scope = createRecipeScope('session-a')
    const ready = abandonedPreload(scope)

    await vi.waitFor(() => expect(requests.length).toBeGreaterThanOrEqual(4))
    expect(scope.getSyncStatus().failed).toBe(true)
    expect(log).toHaveBeenCalledOnce()
    await scope.dispose()
    await ready
  })

  it('does not report a stream request that the scope cancels', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const requests = serveShape(() => delay('infinite'))
    const scope = createRecipeScope('session-a')
    const ready = abandonedPreload(scope)
    await vi.waitFor(() => expect(requests).toHaveLength(1))

    await scope.dispose()
    await ready

    expect(scope.getSyncStatus().failed).toBe(false)
    expect(log).not.toHaveBeenCalled()
  })

  it('retries an unreachable synchronization service at least every 10 seconds', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // ElectricSQL waits a random share of its backoff; take nearly all of it.
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const failure = () => new HttpResponse('unavailable', { status: 502 })
      // Without a cap, the sixth wait would be about 32 s.
      const requests = serveShape(...Array.from({ length: 8 }, () => failure))
      const scope = createRecipeScope('session-a')
      const ready = abandonedPreload(scope)
      for (let attempt = 1; attempt <= 7; attempt++) {
        await vi.advanceTimersByTimeAsync(10_000)
        expect(requests.length).toBeGreaterThan(attempt)
      }
      await scope.dispose()
      await ready
    } finally {
      vi.useRealTimers()
    }
  })

  it(
    'reports a stored recipe whose synchronization never arrives as pending',
    { timeout: 15_000 },
    async () => {
      serveShape(() => shapeResponse())
      serveApi('post', '/api/recipes', () => HttpResponse.json({ txid: 42 }))
      const scope = createRecipeScope('session-a')
      await scope.collection.preload()

      const saving = scope.createRecipe(
        { id: recipeId, name: 'Suppe' },
        { action: 'keep' },
      )

      await expect(saving).rejects.toBeInstanceOf(RecipeSyncPendingError)
      await expect(saving).rejects.not.toThrow(/txId/i)
      await scope.dispose()
    },
  )

  it.each([
    [
      'an edit',
      (scope: RecipeScope) =>
        scope.updateRecipe({ id: recipeId, name: 'Neu' }, 1, {
          action: 'keep',
        }),
      1,
    ],
    ['a deletion', (scope: RecipeScope) => scope.deleteRecipe(recipeId), 0],
  ])(
    'reports %s that the stream does not confirm as pending',
    async (_name, change, storedRecipes) => {
      const { scope, serverRecipes, stream } = createTestRecipeScope({
        recipes: [{ id: recipeId, name: 'Suppe', revision: 1 }],
      })
      await scope.collection.preload()
      stream.withholdConfirmations()

      await expect(change(scope)).rejects.toBeInstanceOf(RecipeSyncPendingError)
      // The server stored the change although the stream never confirmed it.
      expect(serverRecipes()).toHaveLength(storedRecipes)
      await scope.dispose()
    },
  )

  it('lets Electric refetch a 409 without showing a synchronization error', async () => {
    const requests = serveShape(
      () =>
        new HttpResponse('conflict', {
          status: 409,
          headers: { 'electric-handle': 'replacement-handle' },
        }),
      () => shapeResponse([], {}, 'replacement-handle'),
    )
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const scope = createRecipeScope('session-a')
    await scope.collection.preload()

    expect(requests.length).toBeGreaterThanOrEqual(2)
    expect(new URL(requests[1].url).searchParams.has('cache-buster')).toBe(true)
    expect(scope.getSyncStatus().failed).toBe(false)
    expect(log).not.toHaveBeenCalled()
    await scope.dispose()
  })

  it('imports a recipe through the authenticated import API', async () => {
    const recipe = {
      ...importedRecipe,
      name: 'Suppe',
      source: 'https://example.com/rezept',
    }
    const requests = serveApi('post', '/api/recipe-import', () =>
      HttpResponse.json({ recipe, imageFailed: true }),
    )
    const fetchCalls = recordFetchCalls()
    const scope = createRecipeScope('session-a')

    await expect(
      scope.importRecipe('https://example.com/rezept'),
    ).resolves.toEqual({ recipe, imageFailed: true })
    const [request] = requests
    expect(fetchCalls('/api/recipe-import')).toEqual([
      expect.objectContaining({ cache: 'no-store' }),
    ])
    expect(request.headers.get('X-Cookbook-Session')).toBe('session-a')
    expect(await request.json()).toEqual({ url: 'https://example.com/rezept' })
    await scope.dispose()
  })

  it.each([
    [
      'a reported failure',
      () =>
        HttpResponse.json({ code: 'unsupported', error: 'x' }, { status: 422 }),
      'Auf dieser Seite wurde kein Rezept gefunden, das importiert werden kann.',
    ],
    [
      'an unreadable failure',
      () => new HttpResponse('kaputt', { status: 500 }),
      'Das Rezept konnte nicht importiert werden.',
    ],
    [
      'an invalid success response',
      () => HttpResponse.json({ recipe: { name: '' } }),
      'Das Rezept konnte nicht importiert werden.',
    ],
  ])('maps %s to an import error', async (_name, answer, message) => {
    serveApi('post', '/api/recipe-import', answer)
    const scope = createRecipeScope('session-a')
    await expect(scope.importRecipe('https://example.com/x')).rejects.toThrow(
      message,
    )
    await scope.dispose()
  })

  it('sends a photo import as multipart form data', async () => {
    const recipe = { ...importedRecipe, name: 'Apfelkuchen', source: null }
    // The request body streams from the connection: read it before answering.
    let body: FormData | undefined
    const requests = serveApi(
      'post',
      '/api/recipe-photo-import',
      async (request) => {
        body = await request.formData()
        return HttpResponse.json({ recipe })
      },
    )
    const fetchCalls = recordFetchCalls()
    const scope = createRecipeScope('session-a')
    await stubNodeFormData()
    const photo = new Blob(['photo'], { type: 'image/jpeg' })

    await expect(scope.importRecipePhoto(photo)).resolves.toEqual({ recipe })
    const [request] = requests
    expect(fetchCalls('/api/recipe-photo-import')).toEqual([
      expect.objectContaining({ cache: 'no-store' }),
    ])
    expect(request.headers.get('X-Cookbook-Session')).toBe('session-a')
    // The browser sets the multipart boundary; the client must not override it.
    expect(request.headers.get('Content-Type')).toMatch(
      /^multipart\/form-data; boundary=/,
    )
    expect(body?.getAll('photo')).toHaveLength(1)
    expect((body?.get('photo') as File).name).toBe('photo.jpg')
    await scope.dispose()
  })

  it('cancels an import with its own signal', async () => {
    const requests = serveApi('post', '/api/recipe-photo-import', () =>
      delay('infinite'),
    )
    const scope = createRecipeScope('session-a')
    await stubNodeFormData()
    const controller = new AbortController()
    const running = scope.importRecipePhoto(new Blob(['x']), controller.signal)
    await vi.waitFor(() => expect(requests).toHaveLength(1))
    controller.abort()

    await expect(running).rejects.toMatchObject({ name: 'AbortError' })
    await scope.dispose()
  })

  it('ignores a response that arrives after cancelling', async () => {
    const controller = new AbortController()
    serveApi('post', '/api/recipe-import', () => {
      controller.abort()
      return HttpResponse.json({ recipe: { name: 'Spät' } })
    })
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
    serveApi('post', '/api/recipe-photo-import', () =>
      HttpResponse.json({ code, error: 'x' }, { status }),
    )
    const scope = createRecipeScope('session-a')
    await expect(scope.importRecipePhoto(new Blob(['x']))).rejects.toThrow(
      message,
    )
    await scope.dispose()
  })
})
