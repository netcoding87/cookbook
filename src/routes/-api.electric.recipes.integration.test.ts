import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db'
import { proxyRecipes } from '@/routes/api.electric.recipes'
import { getAuthenticatedSession } from '@/lib/auth'
import * as schema from '@/db/schema'
import { baseURL, createVerifiedSession } from '@/test/integration/auth'
import { emailMocks } from '@/test/integration/email'

describe('Recipe synchronization proxy integration', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // Each integration file has its own database, so clearing it only affects
  // the tests of this file.
  beforeEach(async () => {
    emailMocks.messages.length = 0
    await db.delete(schema.verification)
    await db.delete(schema.user)
  })

  it('filters Electric shapes by session and rejects client-controlled filters', async () => {
    process.env.ELECTRIC_URL = 'http://electric.example.test'
    const ownerCookie = await createVerifiedSession(
      'shape-owner@example.test',
      'Shape Owner',
    )
    const otherCookie = await createVerifiedSession(
      'shape-other@example.test',
      'Other User',
    )
    const ownerSession = await getAuthenticatedSession(
      new Request(`${baseURL}/`, { headers: { cookie: ownerCookie } }),
    )
    const otherSession = await getAuthenticatedSession(
      new Request(`${baseURL}/`, { headers: { cookie: otherCookie } }),
    )
    if (!ownerSession || !otherSession) {
      throw new Error('Test user sessions were not created')
    }

    const upstreamRequests: Array<URL> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = new URL(
          input instanceof Request ? input.url : input.toString(),
        )
        upstreamRequests.push(url)
        return Promise.resolve(
          new Response('shape', {
            headers: {
              'content-encoding': 'gzip',
              'content-length': '5',
            },
          }),
        )
      }),
    )
    const clientQuery = 'table=users&where=user_id%3D%27attacker%27&offset=2'

    const ownerResponse = await proxyRecipes({
      request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`, {
        headers: {
          cookie: ownerCookie,
          'x-cookbook-session': ownerSession.session.id,
        },
      }),
    })
    expect(ownerResponse.status).toBe(200)
    expect(ownerResponse.headers.has('content-encoding')).toBe(false)
    expect(ownerResponse.headers.has('content-length')).toBe(false)

    const otherResponse = await proxyRecipes({
      request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`, {
        headers: {
          cookie: otherCookie,
          'x-cookbook-session': otherSession.session.id,
        },
      }),
    })
    expect(otherResponse.status).toBe(200)
    expect(upstreamRequests).toHaveLength(2)
    expect(upstreamRequests[0]?.searchParams.get('table')).toBe('recipes')
    expect(upstreamRequests[0]?.searchParams.get('where')).toBe(
      `user_id='${ownerSession.user.id}'`,
    )
    expect(upstreamRequests[0]?.searchParams.get('offset')).toBe('2')
    expect(upstreamRequests[1]?.searchParams.get('where')).toBe(
      `user_id='${otherSession.user.id}'`,
    )

    const staleResponse = await proxyRecipes({
      request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`, {
        headers: {
          cookie: otherCookie,
          'x-cookbook-session': ownerSession.session.id,
        },
      }),
    })
    expect(staleResponse.status).toBe(401)
    expect(staleResponse.headers.get('cache-control')).toBe('no-store')
    expect(upstreamRequests).toHaveLength(2)

    const anonymousResponse = await proxyRecipes({
      request: new Request(`${baseURL}/api/electric/recipes?${clientQuery}`),
    })
    expect(anonymousResponse.status).toBe(401)
    expect(upstreamRequests).toHaveLength(2)
  })
})
