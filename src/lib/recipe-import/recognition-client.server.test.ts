import { createServer } from 'node:http'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { RecipeImportError } from './model'
import {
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

describe('parseRecognizedRecipe', () => {
  it('rejects additional fields', () => {
    expect(() =>
      parseRecognizedRecipe(JSON.stringify({ ...recipe, extra: true })),
    ).toThrow(RecipeImportError)
  })
})
