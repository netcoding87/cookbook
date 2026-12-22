import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getRecipeSession } from '@/lib/auth'
import {
  RecipeImportError,
  recipeImportErrorMessages,
} from '@/lib/recipe-import/model'
import { recognizeRecipe } from '@/lib/recipe-import/recognition-client.server'
import { postRecipePhotoImport } from './api.recipe-photo-import'
import type * as ClientModule from '@/lib/recipe-import/recognition-client.server'
import type { RecognizedRecipe } from '@/lib/recipe-import/recognition-schema'

vi.mock('@/lib/auth', () => ({ getRecipeSession: vi.fn() }))
vi.mock(
  '@/lib/recipe-import/recognition-client.server',
  async (importOriginal) => ({
    ...(await importOriginal<typeof ClientModule>()),
    recognizeRecipe: vi.fn(),
  }),
)

const secretText = 'Geheimes Familienrezept'
const recognized: RecognizedRecipe = {
  recipeFound: true,
  name: secretText,
  subtitle: null,
  servings: '4 Portionen',
  preparationTime: 'PT15M',
  cookingTime: null,
  restTime: null,
  ingredients: ['200 g Mehl'],
  steps: ['Backen.'],
}

function session(userId: string) {
  return { user: { id: userId }, session: { id: 'session' } } as Awaited<
    ReturnType<typeof getRecipeSession>
  >
}

let photoBytes: Buffer | undefined

async function jpeg() {
  photoBytes ??= await sharp({
    create: { width: 32, height: 24, channels: 3, background: '#808080' },
  })
    .withExif({ IFD0: { Copyright: 'GPS-Ort' } })
    .jpeg()
    .toBuffer()
  return photoBytes
}

/** Serializes the form first, like a body arriving over the network. */
async function request(form: FormData | string = new FormData()) {
  const encoded =
    typeof form === 'string'
      ? new Response(form, { headers: { 'content-type': 'application/json' } })
      : new Response(form)
  return new Request('http://localhost/api/recipe-photo-import', {
    method: 'POST',
    headers: { 'content-type': encoded.headers.get('content-type') ?? '' },
    body: await encoded.arrayBuffer(),
  })
}

async function photoRequest(data?: Buffer) {
  const form = new FormData()
  form.set(
    'photo',
    new Blob([new Uint8Array(data ?? (await jpeg()))], { type: 'image/jpeg' }),
    'photo.jpg',
  )
  return request(form)
}

let warn: ReturnType<typeof vi.spyOn>
let error: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.stubEnv('RECIPE_VISION_BASE_URL', 'https://vision.example.com/v1')
  vi.stubEnv('RECIPE_VISION_MODEL', 'vision-model')
  vi.stubEnv('RECIPE_VISION_API_KEY', 'secret-key')
  vi.stubEnv('RECIPE_PHOTO_IMPORT_DAILY_LIMIT', '1000')
  vi.mocked(getRecipeSession).mockResolvedValue(session(randomUUID()))
  vi.mocked(recognizeRecipe).mockResolvedValue(recognized)
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  error = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  const logged = JSON.stringify([...warn.mock.calls, ...error.mock.calls])
  expect(logged).not.toContain(secretText)
  expect(logged).not.toContain('secret-key')
  expect(logged).not.toContain('base64')
  vi.unstubAllEnvs()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toMatchObject({ code })
}

describe('POST /api/recipe-photo-import', () => {
  it('rejects unauthenticated requests without recognition', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(null)
    const response = await postRecipePhotoImport({
      request: await photoRequest(),
    })
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('rejects requests while photo recognition is not configured', async () => {
    vi.stubEnv('RECIPE_VISION_MODEL', '')
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      404,
      'photo-import-disabled',
    )
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('limits photo imports per user without recognition', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(session(randomUUID()))
    for (let i = 0; i < 5; i++) {
      const response = await postRecipePhotoImport({
        request: await photoRequest(),
      })
      expect(response.status).toBe(200)
    }
    vi.mocked(recognizeRecipe).mockClear()
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      429,
      'rate-limited',
    )
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('applies the daily limit to all users', async () => {
    vi.stubEnv('RECIPE_PHOTO_IMPORT_DAILY_LIMIT', '1')
    expect(
      (await postRecipePhotoImport({ request: await photoRequest() })).status,
    ).toBe(200)
    vi.mocked(getRecipeSession).mockResolvedValue(session(randomUUID()))
    vi.mocked(recognizeRecipe).mockClear()
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      429,
      'rate-limited',
    )
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('rejects a request without a photo', async () => {
    await expectError(
      await postRecipePhotoImport({ request: await request(new FormData()) }),
      400,
      'invalid-image',
    )
    await expectError(
      await postRecipePhotoImport({ request: await request('{"photo":1}') }),
      400,
      'invalid-image',
    )
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('rejects a file that is not an image', async () => {
    await expectError(
      await postRecipePhotoImport({
        request: await photoRequest(Buffer.from('kein Bild')),
      }),
      400,
      'invalid-image',
    )
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('rejects an oversized photo', async () => {
    await expectError(
      await postRecipePhotoImport({
        request: await photoRequest(Buffer.alloc(11 * 1024 * 1024)),
      }),
      400,
      'invalid-image',
    )
    expect(recognizeRecipe).not.toHaveBeenCalled()
  })

  it('stops recognition when the client cancels and keeps the limit used', async () => {
    vi.stubEnv('RECIPE_PHOTO_IMPORT_DAILY_LIMIT', '1')
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    let recognitionSignal: AbortSignal | undefined
    vi.mocked(recognizeRecipe).mockImplementation(
      (_config, _images, options) =>
        new Promise((_resolve, reject) => {
          recognitionSignal = options?.signal
          options?.signal?.addEventListener('abort', () =>
            reject(options.signal?.reason),
          )
        }),
    )
    const controller = new AbortController()
    const original = await photoRequest()
    const running = postRecipePhotoImport({
      request: new Request(original, { signal: controller.signal }),
    })
    await vi.waitFor(() => expect(recognitionSignal).toBeDefined())
    controller.abort()

    const response = await running
    expect(response.status).toBe(499)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(recognitionSignal?.aborted).toBe(true)
    expect(info).toHaveBeenCalledWith('Foto-Import abgebrochen')
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()

    vi.mocked(getRecipeSession).mockResolvedValue(session(randomUUID()))
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      429,
      'rate-limited',
    )
  })

  it('reports an unavailable recognition service', async () => {
    vi.mocked(recognizeRecipe).mockRejectedValue(
      new RecipeImportError('recognition-unavailable'),
    )
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      502,
      'recognition-unavailable',
    )
  })

  it('logs the diagnostic detail but responds with the code only', async () => {
    vi.mocked(recognizeRecipe).mockRejectedValue(
      new RecipeImportError(
        'recognition-unavailable',
        'HTTP 404: No endpoints found matching your data policy',
      ),
    )
    const response = await postRecipePhotoImport({
      request: await photoRequest(),
    })
    expect(await response.json()).toEqual({
      code: 'recognition-unavailable',
      error: recipeImportErrorMessages['recognition-unavailable'],
    })
    expect(warn).toHaveBeenCalledWith(
      'Foto-Import fehlgeschlagen: recognition-unavailable (HTTP 404: No endpoints found matching your data policy)',
    )
  })

  it('reports a photo without a recipe', async () => {
    vi.mocked(recognizeRecipe).mockResolvedValue({
      ...recognized,
      recipeFound: false,
    })
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      422,
      'no-recipe',
    )
  })

  it('reports unexpected failures generically', async () => {
    vi.mocked(recognizeRecipe).mockRejectedValue(new Error(secretText))
    await expectError(
      await postRecipePhotoImport({ request: await photoRequest() }),
      500,
      'unexpected',
    )
  })

  it('returns the recognized draft without an image', async () => {
    const response = await postRecipePhotoImport({
      request: await photoRequest(),
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = await response.json()
    expect(body).toEqual({
      recipe: expect.objectContaining({
        name: secretText,
        servings: '4 Portionen',
        preparationTime: '15 Min.',
        source: null,
      }),
    })

    const [config, images] = vi.mocked(recognizeRecipe).mock.calls[0]
    expect(config).toMatchObject({
      baseUrl: 'https://vision.example.com/v1',
      model: 'vision-model',
      apiKey: 'secret-key',
    })
    expect(images).toHaveLength(1)
    expect(images[0].contentType).toBe('image/jpeg')
    expect((await sharp(images[0].data).metadata()).exif).toBeUndefined()
  })
})
