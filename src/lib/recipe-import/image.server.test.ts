import { createServer } from 'node:http'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { importRecipeImage } from './image.server'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

let server: Server
let origin: string
const files = new Map<string, { type: string; data: Buffer }>()

beforeAll(async () => {
  server = createServer((request, response) => {
    const file = files.get(request.url ?? '')
    if (!file) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'content-type': file.type }).end(file.data)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
})

const testOptions = { isBlocked: () => false }

async function jpegWithMetadata() {
  return sharp({
    create: { width: 30, height: 20, channels: 3, background: '#c05030' },
  })
    .jpeg()
    .withExif({ IFD0: { Copyright: 'Geheim', Artist: 'Jemand' } })
    .toBuffer()
}

describe('importRecipeImage', () => {
  it('returns the image without metadata', async () => {
    const original = await jpegWithMetadata()
    expect((await sharp(original).metadata()).exif).toBeDefined()
    files.set('/bild.jpg', { type: 'image/jpeg', data: original })

    const image = await importRecipeImage(`${origin}/bild.jpg`, testOptions)
    expect(image?.contentType).toBe('image/jpeg')
    const data = Buffer.from(image!.data, 'base64')
    const metadata = await sharp(data).metadata()
    expect(metadata.exif).toBeUndefined()
    expect(metadata.width).toBe(30)
  })

  it('detects the type from the data instead of the header', async () => {
    const png = await sharp({
      create: { width: 4, height: 4, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer()
    files.set('/bild', { type: 'application/octet-stream', data: png })
    expect(
      (await importRecipeImage(`${origin}/bild`, testOptions))?.contentType,
    ).toBe('image/png')
  })

  it('rejects unsupported data', async () => {
    files.set('/bild.svg', {
      type: 'image/svg+xml',
      data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    })
    expect(
      await importRecipeImage(`${origin}/bild.svg`, testOptions),
    ).toBeNull()
  })

  it('rejects oversize images', async () => {
    files.set('/gross.jpg', {
      type: 'image/jpeg',
      data: await jpegWithMetadata(),
    })
    expect(
      await importRecipeImage(`${origin}/gross.jpg`, {
        ...testOptions,
        maxBytes: 10,
      }),
    ).toBeNull()
  })

  it('returns null for unreachable or blocked images', async () => {
    expect(
      await importRecipeImage(`${origin}/fehlt.jpg`, testOptions),
    ).toBeNull()
    expect(await importRecipeImage(`${origin}/bild.jpg`)).toBeNull()
  })
})
