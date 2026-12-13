import { lookup as dnsLookup } from 'node:dns'
import { isIP } from 'node:net'
import { Agent, fetch } from 'undici'
import { isBlockedAddress } from './address-policy.server'
import { parseImportUrl } from './link'
import { RecipeImportError } from './model'
import type { LookupAddress, LookupOptions } from 'node:dns'

export { parseImportUrl } from './link'

export const maxHtmlBytes = 3 * 1024 * 1024
export const maxImageBytes = 10 * 1024 * 1024
const defaultTimeoutMs = 10_000
const defaultMaxRedirects = 5
const redirectStatuses = new Set([301, 302, 303, 307, 308])
const userAgent = 'Mozilla/5.0 (compatible; CookbookRecipeImport/1.0)'

export type SafeFetchOptions = {
  accept: string
  maxBytes: number
  timeoutMs?: number
  maxRedirects?: number
  /** Overridable for tests that run against loopback servers. */
  isBlocked?: (address: string) => boolean
}

export type SafeFetchResult = {
  url: string
  contentType: string | null
  body: Buffer
}

class BlockedAddressError extends Error {
  constructor() {
    super('Blocked address')
    this.name = 'BlockedAddressError'
  }
}

function hostAddress(url: URL) {
  return url.hostname.replace(/^\[(.*)\]$/, '$1')
}

function createAgent(isBlocked: (address: string) => boolean) {
  return new Agent({
    connect: {
      lookup(
        hostname: string,
        options: LookupOptions,
        callback: (
          error: NodeJS.ErrnoException | null,
          address: string | Array<LookupAddress>,
          family?: number,
        ) => void,
      ) {
        dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
          if (error) {
            callback(error, [])
            return
          }
          if (
            addresses.length === 0 ||
            addresses.some(({ address }) => isBlocked(address))
          ) {
            callback(new BlockedAddressError(), [])
            return
          }
          if (options.all) callback(null, addresses)
          else callback(null, addresses[0].address, addresses[0].family)
        })
      },
    },
  })
}

function isBlockedError(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth++) {
    if (current instanceof BlockedAddressError) return true
    if (current instanceof RecipeImportError)
      return current.code === 'blocked-address'
    current = (current as { cause?: unknown }).cause
  }
  return false
}

async function readLimited(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
) {
  if (!body) return Buffer.alloc(0)
  const chunks: Array<Uint8Array> = []
  let total = 0
  const reader = body.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        throw new RecipeImportError('fetch-failed')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks, total)
}

/**
 * Requests a public http(s) resource with redirect, time, and size limits.
 * Every connection is checked against the address block list at connect time.
 */
export async function safeFetch(
  link: string,
  {
    accept,
    maxBytes,
    timeoutMs = defaultTimeoutMs,
    maxRedirects = defaultMaxRedirects,
    isBlocked = isBlockedAddress,
  }: SafeFetchOptions,
): Promise<SafeFetchResult> {
  const initialUrl = parseImportUrl(link)
  if (!initialUrl) throw new RecipeImportError('invalid-url')
  let url: URL = initialUrl

  const agent = createAgent(isBlocked)
  const signal = AbortSignal.timeout(timeoutMs)
  try {
    for (let redirects = 0; ; redirects++) {
      const literal = hostAddress(url)
      if (isIP(literal) && isBlocked(literal))
        throw new RecipeImportError('blocked-address')

      const response = await fetch(url, {
        dispatcher: agent,
        headers: { accept, 'user-agent': userAgent },
        redirect: 'manual',
        signal,
      })

      if (redirectStatuses.has(response.status)) {
        await response.body?.cancel()
        const location = response.headers.get('location')
        const next: URL | null = location
          ? parseImportUrl(location, url.href)
          : null
        if (!next || redirects >= maxRedirects)
          throw new RecipeImportError('fetch-failed')
        url = next
        continue
      }
      if (!response.ok) {
        await response.body?.cancel()
        throw new RecipeImportError('fetch-failed')
      }

      const length = Number(response.headers.get('content-length'))
      if (length > maxBytes) {
        await response.body?.cancel()
        throw new RecipeImportError('fetch-failed')
      }
      return {
        url: url.href,
        contentType: response.headers.get('content-type'),
        body: await readLimited(
          response.body as ReadableStream<Uint8Array> | null,
          maxBytes,
        ),
      }
    }
  } catch (error) {
    if (isBlockedError(error)) throw new RecipeImportError('blocked-address')
    if (error instanceof RecipeImportError) throw error
    throw new RecipeImportError('fetch-failed')
  } finally {
    void agent.close()
  }
}
