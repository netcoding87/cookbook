import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { RecipeImportError } from './model'
import {
  maxRecognitionImageEdge,
  preparePhotoForRecognition,
} from './photo.server'

function photo(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 3, background: '#c08040' },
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

describe('preparePhotoForRecognition', () => {
  it('removes EXIF metadata including GPS location', async () => {
    const input = await photo(64, 48)
      .withExif({
        IFD0: { Copyright: 'Oma' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 0/1 0/1' },
      })
      .jpeg()
      .toBuffer()
    expect((await sharp(input).metadata()).exif).toBeDefined()

    const prepared = await preparePhotoForRecognition(input)
    const metadata = await sharp(prepared.data).metadata()
    expect(prepared.contentType).toBe('image/jpeg')
    expect(metadata.format).toBe('jpeg')
    expect(metadata.exif).toBeUndefined()
    expect(metadata.icc).toBeUndefined()
  })

  it('downscales large photos to the recognition size', async () => {
    const input = await photo(3000, 2000).png().toBuffer()
    const { data } = await preparePhotoForRecognition(input)
    const { width, height } = await sharp(data).metadata()
    expect(width).toBe(maxRecognitionImageEdge)
    expect(height).toBe(Math.round((maxRecognitionImageEdge * 2) / 3))
  })

  it('does not enlarge small photos', async () => {
    const input = await photo(400, 300).webp().toBuffer()
    const { data } = await preparePhotoForRecognition(input)
    const { width, height } = await sharp(data).metadata()
    expect([width, height]).toEqual([400, 300])
  })

  it('rejects data that is not a supported image', async () => {
    expect(
      await failureCode(preparePhotoForRecognition(Buffer.from('kein Bild'))),
    ).toBe('invalid-image')
    expect(await failureCode(preparePhotoForRecognition(Buffer.alloc(0)))).toBe(
      'invalid-image',
    )
  })

  it('rejects oversized photos', async () => {
    expect(
      await failureCode(
        preparePhotoForRecognition(Buffer.alloc(10 * 1024 * 1024 + 1)),
      ),
    ).toBe('invalid-image')
  })
})
