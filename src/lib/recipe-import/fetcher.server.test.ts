import { createServer } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { parseImportUrl, safeFetch } from './fetcher.server'
import type { AddressInfo } from 'node:net'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { SafeFetchOptions } from './fetcher.server'

type Handler = (request: IncomingMessage, response: ServerResponse) => void

let server: Server
let origin: string
const routes = new Map<string, Handler>()

beforeAll(async () => {
  server = createServer((request, response) => {
    const handler = routes.get(request.url ?? '')
    if (handler) handler(request, response)
    else response.writeHead(404).end()
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
})

const allowAll: SafeFetchOptions = {
  accept: 'text/html',
  maxBytes: 1024,
  isBlocked: () => false,
}

async function failureCode(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return (error as { code?: string }).code
  }
  return 'no-error'
}

describe('parseImportUrl', () => {
  it.each([
    'ftp://example.com/x',
    'javascript:alert(1)',
    'nonsense',
    'https://user:pw@example.com/',
  ])('rejects %s', (value) => {
    expect(parseImportUrl(value)).toBeNull()
  })

  it('accepts http and https links', () => {
    expect(parseImportUrl('https://example.com/a')?.href).toBe(
      'https://example.com/a',
    )
  })
})

describe('safeFetch', () => {
  it('returns the body, content type, and final URL', async () => {
    routes.set('/ok', (request, response) => {
      response.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'x-user-agent': request.headers['user-agent'] ?? '',
      })
      response.end('<p>Hallo</p>')
    })
    routes.set('/redirect', (_request, response) => {
      response.writeHead(302, { location: '/ok' }).end()
    })

    const result = await safeFetch(`${origin}/redirect`, allowAll)
    expect(result.url).toBe(`${origin}/ok`)
    expect(result.contentType).toBe('text/html; charset=utf-8')
    expect(result.body.toString()).toBe('<p>Hallo</p>')
  })

  it('stops after too many redirects', async () => {
    routes.set('/loop', (_request, response) => {
      response.writeHead(301, { location: '/loop' }).end()
    })
    expect(
      await failureCode(
        safeFetch(`${origin}/loop`, { ...allowAll, maxRedirects: 2 }),
      ),
    ).toBe('fetch-failed')
  })

  it('aborts slow responses', async () => {
    routes.set('/slow', (_request, response) => {
      setTimeout(() => response.writeHead(200).end('spät'), 500)
    })
    expect(
      await failureCode(
        safeFetch(`${origin}/slow`, { ...allowAll, timeoutMs: 50 }),
      ),
    ).toBe('fetch-failed')
  })

  it('rejects declared and streamed oversize bodies', async () => {
    routes.set('/large', (_request, response) => {
      response.writeHead(200, { 'content-length': '2048' })
      response.end('x'.repeat(2048))
    })
    routes.set('/large-stream', (_request, response) => {
      response.writeHead(200)
      response.write('x'.repeat(800))
      response.end('x'.repeat(800))
    })
    expect(await failureCode(safeFetch(`${origin}/large`, allowAll))).toBe(
      'fetch-failed',
    )
    expect(
      await failureCode(safeFetch(`${origin}/large-stream`, allowAll)),
    ).toBe('fetch-failed')
  })

  it('rejects error statuses', async () => {
    routes.set('/forbidden', (_request, response) => {
      response.writeHead(403).end('nein')
    })
    expect(await failureCode(safeFetch(`${origin}/forbidden`, allowAll))).toBe(
      'fetch-failed',
    )
  })

  it('blocks redirects to blocked address literals', async () => {
    routes.set('/to-internal', (_request, response) => {
      response.writeHead(302, { location: 'http://127.0.0.2/admin' }).end()
    })
    expect(
      await failureCode(
        safeFetch(`${origin}/to-internal`, {
          ...allowAll,
          isBlocked: (address) => address === '127.0.0.2',
        }),
      ),
    ).toBe('blocked-address')
  })

  it('blocks host names that resolve to blocked addresses', async () => {
    const port = (server.address() as AddressInfo).port
    routes.set('/resolved', (_request, response) => {
      response.writeHead(200).end('intern')
    })
    expect(
      await failureCode(
        safeFetch(`http://localhost:${port}/resolved`, {
          ...allowAll,
          isBlocked: () => true,
        }),
      ),
    ).toBe('blocked-address')
  })

  it('blocks loopback addresses by default', async () => {
    expect(
      await failureCode(
        safeFetch(`${origin}/ok`, { accept: 'text/html', maxBytes: 1024 }),
      ),
    ).toBe('blocked-address')
  })
})
