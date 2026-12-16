import { createServer } from 'node:http'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { RecipeImportError } from './model'
import {
  diagnosticText,
  parseRecognizedRecipe,
  recognizeRecipe,
} from './recognition-client.server'
import type { AddressInfo } from 'node:net'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { RecognizedRecipe } from './recognition-schema'

type Handler = (
  request: IncomingMessage,
  body: string,
  response: ServerResponse,
) => void

let server: Server
let baseUrl: string
let handler: Handler
let received: { headers: IncomingMessage['headers']; body: string } | null

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk: Buffer) => (body += chunk.toString('utf8')))
    request.on('end', () => {
      received = { headers: request.headers, body }
      if (request.url !== '/v1/chat/completions') {
        response.writeHead(404).end()
        return
      }
      handler(request, body, response)
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
})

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
  handler = (_request, _body, response) => {
    response
      .writeHead(status, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ choices: [{ message: { content } }] }))
  }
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
    expect(received!.headers.authorization).toBe('Bearer secret-key')
    expect(received!.body).not.toContain('secret-key')
  })

  it('sends no authorization header without an API key', async () => {
    answer(JSON.stringify(recipe))
    await recognize(null)
    expect(received!.headers.authorization).toBeUndefined()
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
    handler = (_request, _body, response) => {
      response.writeHead(200).end('<html>Gateway</html>')
    }
    expect(await failureCode(recognize())).toBe('recognition-unavailable')
  })

  it('reports a timeout as unavailable', async () => {
    handler = () => {
      // Never answers.
    }
    expect(await failureCode(recognize(null, 50))).toBe(
      'recognition-unavailable',
    )
  })

  it('stops the call when the signal is aborted', async () => {
    let closed: () => void = () => {}
    const connectionClosed = new Promise<void>((resolve) => {
      closed = resolve
    })
    let started: () => void = () => {}
    const requestReceived = new Promise<void>((resolve) => {
      started = resolve
    })
    handler = (_request, _body, response) => {
      // Never answers; records when the client goes away.
      response.on('close', closed)
      started()
    }
    const controller = new AbortController()
    const running = recognizeRecipe(
      { baseUrl, model: 'vision-model', apiKey: null },
      [image],
      { signal: controller.signal },
    )
    await requestReceived
    controller.abort()

    await expect(running).rejects.toMatchObject({ name: 'AbortError' })
    await connectionClosed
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
    expect(
      await failureCode(
        recognizeRecipe(
          { baseUrl: 'http://127.0.0.1:1/v1', model: 'm', apiKey: null },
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
  handler = (_request, _body, response) => {
    response
      .writeHead(status, { 'Content-Type': 'application/json' })
      .end(typeof body === 'string' ? body : JSON.stringify(body))
  }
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
    handler = () => {
      // Never answers.
    }
    expect((await failure(recognize(null, 50))).detail).toBe(
      'timeout after 0.05 s',
    )
  })

  it('names the network error code', async () => {
    const closed = createServer()
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve))
    const { port } = closed.address() as AddressInfo
    await new Promise((resolve) => closed.close(resolve))
    const { detail } = await failure(
      recognizeRecipe(
        { baseUrl: `http://127.0.0.1:${port}/v1`, model: 'm', apiKey: null },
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
    handler = (_request, _body, response) => {
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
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
    }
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
