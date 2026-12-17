import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRecipe,
  deleteRecipe,
  getRecipe,
  updateRecipe,
} from './api.recipes'
import { db } from '@/db'
import { getRecipeSession } from '@/lib/auth'

vi.mock('@/lib/auth', () => ({ getRecipeSession: vi.fn() }))
vi.mock('@/db', () => ({
  db: { delete: vi.fn(), select: vi.fn(), transaction: vi.fn() },
}))

const session = { user: { id: 'test-user' } } as Awaited<
  ReturnType<typeof getRecipeSession>
>
const recipeId = '98bfbf4a-5d4a-4771-8dce-e68f949c688f'
const recipe = { id: recipeId, name: 'Suppe' }

function recipeRequest(
  method: string,
  body?: BodyInit,
  headers: Record<string, string> = {},
  search = '',
) {
  return new Request(`http://localhost/api/recipes${search}`, {
    body,
    duplex: 'half',
    headers,
    method,
  } as RequestInit)
}

function json(value: unknown) {
  return [
    JSON.stringify(value),
    { 'content-type': 'application/json' },
  ] as const
}

async function expectRejected(
  response: Response,
  status: number,
  error?: string,
) {
  expect(response.status).toBe(status)
  const body = (await response.json()) as { error: string }
  if (error) expect(body.error).toBe(error)
  expect(db.transaction).not.toHaveBeenCalled()
  expect(db.select).not.toHaveBeenCalled()
  expect(db.delete).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.mocked(getRecipeSession).mockResolvedValue(session)
})

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

describe('recipe API request validation', () => {
  it.each([
    ['GET', getRecipe, `?id=${recipeId}`],
    ['POST', createRecipe, ''],
    ['PUT', updateRecipe, ''],
    ['DELETE', deleteRecipe, ''],
  ])('rejects an unauthenticated %s', async (method, handler, search) => {
    vi.mocked(getRecipeSession).mockResolvedValue(null)
    const response = await handler({
      request: recipeRequest(method, undefined, {}, search),
    })
    await expectRejected(response, 401, 'Authentifizierung erforderlich.')
  })

  it.each(['', '?id=keine-uuid'])(
    'rejects loading with the invalid id query "%s"',
    async (search) => {
      const response = await getRecipe({
        request: recipeRequest('GET', undefined, {}, search),
      })
      await expectRejected(response, 400, 'Ungültige Rezept-ID.')
    },
  )

  it('rejects a declared request size above the limit', async () => {
    const response = await createRecipe({
      request: recipeRequest('POST', '{}', {
        'content-length': String(100 * 1024 * 1024),
        'content-type': 'application/json',
      }),
    })
    await expectRejected(response, 413, 'Die Anfrage ist zu groß.')
  })

  it('stops reading a streamed request once it exceeds the limit', async () => {
    const chunk = new Uint8Array(1024 * 1024)
    let sent = 0
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1
        if (sent > 100) controller.close()
        else controller.enqueue(chunk)
      },
    })
    const response = await createRecipe({
      request: recipeRequest('POST', body, {
        'content-type': 'application/json',
      }),
    })
    await expectRejected(response, 413, 'Die Anfrage ist zu groß.')
    expect(sent).toBeLessThan(100)
  })

  it('rejects a request without a body', async () => {
    const response = await createRecipe({
      request: recipeRequest('POST', undefined, {
        'content-type': 'application/json',
      }),
    })
    await expectRejected(response, 400, 'Ungültige Anfrage.')
  })

  it('rejects an unsupported request type', async () => {
    const response = await createRecipe({
      request: recipeRequest('POST', 'name=Suppe', {
        'content-type': 'application/x-www-form-urlencoded',
      }),
    })
    await expectRejected(response, 415, 'Nicht unterstützter Anfragetyp.')
  })

  it('rejects malformed JSON', async () => {
    const response = await createRecipe({
      request: recipeRequest('POST', '{"name":', {
        'content-type': 'application/json',
      }),
    })
    await expectRejected(response, 400, 'Ungültige Anfrage.')
  })

  it('rejects a multipart request without recipe data', async () => {
    const form = new FormData()
    form.set('imageAction', 'keep')
    const encoded = new Response(form)
    const response = await createRecipe({
      request: recipeRequest('POST', await encoded.arrayBuffer(), {
        'content-type': encoded.headers.get('content-type') ?? '',
      }),
    })
    await expectRejected(response, 400, 'Ungültige Anfrage.')
  })

  it('rejects an edit without the expected revision', async () => {
    const response = await updateRecipe({
      request: recipeRequest('PUT', ...json({ recipe, imageAction: 'keep' })),
    })
    await expectRejected(response, 400, 'Ungültige Anfrage.')
  })

  it('rejects a multipart edit without the expected revision', async () => {
    const form = new FormData()
    form.set('recipe', JSON.stringify(recipe))
    form.set('imageAction', 'keep')
    const encoded = new Response(form)
    const response = await updateRecipe({
      request: recipeRequest('PUT', await encoded.arrayBuffer(), {
        'content-type': encoded.headers.get('content-type') ?? '',
      }),
    })
    await expectRejected(response, 400, 'Ungültiges Rezept.')
  })

  it.each([
    ['malformed JSON', '{"id":'],
    ['an invalid id', JSON.stringify({ id: 'keine-uuid' })],
  ])('rejects deleting with %s', async (_name, body) => {
    const response = await deleteRecipe({
      request: recipeRequest('DELETE', body, {
        'content-type': 'application/json',
      }),
    })
    await expectRejected(response, 400, 'Ungültige Rezept-ID.')
  })
})
