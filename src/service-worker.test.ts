import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// These tests inspect the service worker emitted by `npm run build`. They
// are skipped when no build output is present.
const swPath = join(process.cwd(), '.output/public/sw.js')
const hasBuildOutput = existsSync(swPath)

const staticAssetPattern = /\.(js|css|html|png|jpg|svg|ico|webmanifest|woff2?)$/

describe.skipIf(!hasBuildOutput)('built service worker', () => {
  const sw = hasBuildOutput ? readFileSync(swPath, 'utf8') : ''

  it('registers no navigation fallback', () => {
    expect(sw).not.toContain('navigateFallback')
    expect(sw).not.toContain('createHandlerBoundToURL')
    expect(sw).not.toContain('NavigationRoute')
  })

  it('registers no runtime caching routes', () => {
    expect(sw).not.toContain('registerRoute')
    expect(sw).not.toContain('NetworkFirst')
    expect(sw).not.toContain('StaleWhileRevalidate')
    expect(sw).not.toContain('CacheFirst')
  })

  it('precaches only static assets', () => {
    const urls = [...sw.matchAll(/url:\s*[`"']([^`"']+)[`"']/g)].map(
      (match) => match[1],
    )
    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) expect(url).toMatch(staticAssetPattern)
  })

  it('references no API, synchronization, or shared-recipe endpoints', () => {
    expect(sw).not.toContain('/api/')
    expect(sw).not.toContain('electric')
    expect(sw).not.toMatch(/url:\s*[`"']share\//)
  })
})
