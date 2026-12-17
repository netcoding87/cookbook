import { createServer } from 'node:net'
import { HttpResponse, delay, http, passthrough } from 'msw'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { RecipeImportError } from './model'
import {
  diagnosticText,
  parseRecognizedRecipe,
  recognizeRecipe,
} from './recognition-client.server'
import type { AddressInfo } from 'node:net'
import type { RecognizedRecipe } from './recognition-schema'
import { server } from '@/test/msw/server'

const baseUrl = 'https://vision.example.test/v1'
// A loopback port that was just released: requests to it fail with a real
// ECONNREFUSED without leaving the machine.
let unreachableBaseUrl: string

beforeAll(async () => {
  const closed = createServer()
  await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve))
  const { port } = closed.address() as AddressInfo
  await new Promise((resolve) => closed.close(resolve))
  unreachableBaseUrl = `http://127.0.0.1:${port}/v1`
})

function allowUnreachableService() {
  server.use(http.post(`${unreachableBaseUrl}/*`, () => passthrough()))
}

let received: { headers: Headers; body: string } | null

type Responder = (request: Request) => Response | Promise<Response>

function handle(respondTo: Responder) {
  server.use(
    http.post(`${baseUrl}/chat/completions`, async ({ request }) => {
      received = {
        headers: request.headers,
        body: await request.clone().text(),
      }
      return respondTo(request)
    }),
  )
}

function neverAnswer() {
  handle(async () => {
    await delay('infinite')
    return new Response()
  })
}

beforeEach(() => {
  received = null
})

const recipe: RecognizedRecipe = {
  recipeFound: true,
  name: 'Apfelkuchen',
  subtitle: null,
  servings: null,
  preparationTime: 'PT20M',
  cookingTime: null,
  restTime: null,
  ingredients: ['200 g Mehl'],
  steps: ['Backen.'],
}

function answer(content: unknown, status = 200) {
  handle(() =>
    HttpResponse.json({ choices: [{ message: { content } }] }, { status }),
  )
}

const image = { contentType: 'image/jpeg', data: Buffer.from('jpeg-bytes') }

function recognize(apiKey: string | null = 'secret-key', timeoutMs?: number) {
  return recognizeRecipe({ baseUrl, model: 'vision-model', apiKey }, [image], {
    timeoutMs,
  })
}

async function failureCode(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof RecipeImportError ? error.code : 'other'
  }
  return 'no-error'
}

describe('recognizeRecipe', () => {
  it('returns the recognized recipe and sends the expected request', async () => {
    answer(JSON.stringify(recipe))
    await expect(recognize()).resolves.toEqual(recipe)

    const body = JSON.parse(received!.body)
    expect(body).toMatchObject({
      model: 'vision-model',
      temperature: 0,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'recipe', strict: true },
      },
    })
    expect(body.messages[0]).toMatchObject({ role: 'system' })
    expect(body.messages[1].content[0]).toEqual({
      type: 'image_url',
      image_url: {
        url: `data:image/jpeg;base64,${image.data.toString('base64')}`,
      },
    })
    expect(received!.headers.get('authorization')).toBe('Bearer secret-key')
    expect(received!.body).not.toContain('secret-key')
  })

  it('sends no authorization header without an API key', async () => {
    answer(JSON.stringify(recipe))
    await recognize(null)
    expect(received!.headers.get('authorization')).toBeNull()
  })

  it('accepts JSON wrapped in a code fence', async () => {
    answer('```json\n' + JSON.stringify(recipe) + '\n```')
    await expect(recognize()).resolves.toEqual(recipe)
  })

  it('accepts content given as text parts', async () => {
    answer([{ type: 'text', text: JSON.stringify(recipe) }])
    await expect(recognize()).resolves.toEqual(recipe)
  })

  it('reports invalid JSON as no recipe', async () => {
    answer('Ich sehe ein leckeres Rezept!')
    expect(await failureCode(recognize())).toBe('no-recipe')
  })

  it('reports a schema mismatch as no recipe', async () => {
    answer(JSON.stringify({ ...recipe, ingredients: 'Mehl' }))
    expect(await failureCode(recognize())).toBe('no-recipe')
  })

  it('reports an error status as unavailable', async () => {
    answer('', 503)
    expect(await failureCode(recognize())).toBe('recognition-unavailable')
  })

  it('reports an unexpected response envelope as unavailable', async () => {
    handle(() => new HttpResponse('<html>Gateway</html>'))
    expect(await failureCode(recognize())).toBe('recognition-unavailable')
  })

  it('reports a timeout as unavailable', async () => {
    neverAnswer()
    expect(await failureCode(recognize(null, 50))).toBe(
      'recognition-unavailable',
    )
  })

  it('stops the call when the signal is aborted', async () => {
    let closed: () => void = () => {}
    const requestAborted = new Promise<void>((resolve) => {
      closed = resolve
    })
    let started: () => void = () => {}
    const requestReceived = new Promise<void>((resolve) => {
      started = resolve
    })
    handle(async (request) => {
      // Never answers; records when the client goes away.
      request.signal.addEventListener('abort', closed)
      started()
      await delay('infinite')
      return new Response()
    })
    const controller = new AbortController()
    const running = recognizeRecipe(
      { baseUrl, model: 'vision-model', apiKey: null },
      [image],
      { signal: controller.signal },
    )
    await requestReceived
    controller.abort()

    await expect(running).rejects.toMatchObject({ name: 'AbortError' })
    await requestAborted
  })

  it('reports an oversized response as unavailable', async () => {
    answer(JSON.stringify(recipe))
    expect(
      await failureCode(
        recognizeRecipe({ baseUrl, model: 'm', apiKey: null }, [image], {
          maxResponseBytes: 10,
        }),
      ),
    ).toBe('recognition-unavailable')
  })

  it('reports an unreachable service as unavailable', async () => {
    allowUnreachableService()
    expect(
      await failureCode(
        recognizeRecipe(
          { baseUrl: unreachableBaseUrl, model: 'm', apiKey: null },
          [image],
        ),
      ),
    ).toBe('recognition-unavailable')
  })
})

async function failure(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (error instanceof RecipeImportError)
      return { code: error.code, detail: error.detail }
    throw error
  }
  throw new Error('Expected a failure')
}

function respond(status: number, body: unknown) {
  handle(
    () =>
      new HttpResponse(typeof body === 'string' ? body : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  )
}

describe('recognizeRecipe diagnostics', () => {
  it('names the status and the provider error message', async () => {
    respond(404, {
      error: {
        code: 404,
        message: 'No endpoints found matching your data policy',
        metadata: { provider_name: 'Anthropic' },
      },
    })
    expect(await failure(recognize())).toEqual({
      code: 'recognition-unavailable',
      detail:
        'HTTP 404: No endpoints found matching your data policy (provider Anthropic)',
    })
  })

  it('adds the upstream provider error from metadata.raw', async () => {
    respond(429, {
      error: {
        code: 429,
        message: 'Provider returned error',
        metadata: {
          provider_name: 'Google AI Studio',
          raw: JSON.stringify({
            error: {
              code: 429,
              message: 'Resource has been exhausted (e.g. check quota).',
              status: 'RESOURCE_EXHAUSTED',
            },
          }),
        },
      },
    })
    expect((await failure(recognize())).detail).toBe(
      'HTTP 429: Provider returned error (provider Google AI Studio): Resource has been exhausted (e.g. check quota). [RESOURCE_EXHAUSTED]',
    )
  })

  it('adds a plain-text upstream error', async () => {
    respond(429, {
      error: {
        message: 'Provider returned error',
        metadata: {
          provider_name: 'Google AI Studio',
          raw: 'model:free is temporarily rate-limited upstream. Please retry shortly.',
        },
      },
    })
    expect((await failure(recognize())).detail).toBe(
      'HTTP 429: Provider returned error (provider Google AI Studio): model:free is temporarily rate-limited upstream. Please retry shortly.',
    )
  })

  it('redacts and shortens a long upstream error', async () => {
    respond(429, {
      error: {
        message: 'Provider returned error',
        metadata: { raw: { detail: `key secret-key ${'x'.repeat(400)}` } },
      },
    })
    const { detail } = await failure(recognize())
    expect(detail).toHaveLength(300)
    expect(detail).toContain('[redacted]')
    expect(detail).not.toContain('secret-key')
  })

  it('names the status of an error without a readable body', async () => {
    respond(503, '<html>Bad Gateway</html>')
    expect((await failure(recognize())).detail).toBe('HTTP 503')
  })

  it('redacts the API key from provider messages', async () => {
    respond(401, { error: { message: 'Invalid key secret-key provided' } })
    const { detail } = await failure(recognize())
    expect(detail).toBe('HTTP 401: Invalid key [redacted] provided')
  })

  it('names a timeout', async () => {
    neverAnswer()
    expect((await failure(recognize(null, 50))).detail).toBe(
      'timeout after 0.05 s',
    )
  })

  it('names the network error code', async () => {
    allowUnreachableService()
    const { detail } = await failure(
      recognizeRecipe(
        { baseUrl: unreachableBaseUrl, model: 'm', apiKey: null },
        [image],
      ),
    )
    expect(detail).toBe('network ECONNREFUSED')
  })

  it('names an oversized response', async () => {
    answer(JSON.stringify(recipe))
    const { detail } = await failure(
      recognizeRecipe({ baseUrl, model: 'm', apiKey: null }, [image], {
        maxResponseBytes: 10,
      }),
    )
    expect(detail).toBe('response larger than 10 bytes')
  })

  it('names an error object returned with status 200', async () => {
    respond(200, { error: { message: 'Provider returned error' } })
    expect((await failure(recognize())).detail).toBe(
      'error in response: Provider returned error',
    )
  })

  it('names an unexpected response envelope', async () => {
    respond(200, { result: 'ok' })
    expect((await failure(recognize())).detail).toBe(
      'response is not a chat completion',
    )
  })

  it('names model output that is not JSON without logging it', async () => {
    answer('Geheimes Familienrezept: 200 g Mehl')
    const result = await failure(recognize())
    expect(result).toEqual({
      code: 'no-recipe',
      detail: 'model output is not JSON',
    })
    expect(result.detail).not.toContain('Mehl')
  })

  it('names the schema paths and the finish reason', async () => {
    handle(() =>
      HttpResponse.json({
        choices: [
          {
            finish_reason: 'length',
            message: {
              content: JSON.stringify({ ...recipe, ingredients: 'Mehl' }),
            },
          },
        ],
      }),
    )
    expect((await failure(recognize())).detail).toBe(
      'model output does not match the schema at ingredients, finish_reason length',
    )
  })
})

describe('diagnosticText', () => {
  it('collapses whitespace and shortens long messages', () => {
    const text = diagnosticText(`HTTP 400:\n  ${'x'.repeat(400)}`)
    expect(text).toHaveLength(300)
    expect(text.startsWith('HTTP 400: xxx')).toBe(true)
    expect(text.endsWith('…')).toBe(true)
  })

  it('redacts bearer tokens and key-like values', () => {
    expect(
      diagnosticText('Bearer abc.def failed for sk-or-v1-0123456789abcdef'),
    ).toBe('Bearer [redacted] failed for [redacted]')
  })
})

describe('parseRecognizedRecipe', () => {
  it('rejects additional fields', () => {
    expect(() =>
      parseRecognizedRecipe(JSON.stringify({ ...recipe, extra: true })),
    ).toThrow(RecipeImportError)
  })
})
