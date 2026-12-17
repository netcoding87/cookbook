import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAboutRuntimeInfo } from './api.about'
import { getRecipeSession } from '@/lib/auth'

vi.mock('@/lib/auth', () => ({ getRecipeSession: vi.fn() }))

const session = {
  user: { id: 'user' },
  session: { id: 'session' },
} as Awaited<ReturnType<typeof getRecipeSession>>

function request() {
  return new Request('http://localhost/api/about')
}

beforeEach(() => {
  vi.stubEnv('RECIPE_VISION_BASE_URL', 'https://vision.example.com/v1')
  vi.stubEnv('RECIPE_VISION_MODEL', 'vision-model')
  vi.stubEnv('RECIPE_VISION_API_KEY', 'secret-key')
  vi.mocked(getRecipeSession).mockResolvedValue(session)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('GET /api/about', () => {
  it('returns only the recognition model to signed-in users', async () => {
    const response = await getAboutRuntimeInfo({ request: request() })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = await response.text()
    expect(JSON.parse(body)).toEqual({ recognitionModel: 'vision-model' })
    expect(body).not.toContain('vision.example.com')
    expect(body).not.toContain('secret-key')
  })

  it('returns no model while recognition is not configured', async () => {
    vi.stubEnv('RECIPE_VISION_BASE_URL', '')
    const response = await getAboutRuntimeInfo({ request: request() })
    expect(await response.json()).toEqual({ recognitionModel: null })
  })

  it('rejects requests without a session', async () => {
    vi.mocked(getRecipeSession).mockResolvedValue(null)
    const response = await getAboutRuntimeInfo({ request: request() })
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).not.toContain('vision-model')
  })
})
