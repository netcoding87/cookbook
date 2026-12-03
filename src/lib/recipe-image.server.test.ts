import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'
import {
  RecipeImageError,
  maxRecipeImageBytes,
  validateRecipeImage,
} from './recipe-image.server'

function imageFile(data: Buffer, type: string) {
  return new File([new Uint8Array(data)], 'recipe-image', { type })
}

describe('recipe image validation', () => {
  it.each([
    ['jpeg', 'image/jpeg'],
    ['png', 'image/png'],
    ['gif', 'image/gif'],
    ['webp', 'image/webp'],
  ] as const)('preserves the original %s file', async (format, type) => {
    const input = await sharp({
      create: {
        width: 40,
        height: 20,
        channels: 3,
        background: '#ff0000',
      },
    })
      .toFormat(format)
      .toBuffer()
    const result = await validateRecipeImage(imageFile(input, type))
    expect(result.data).toEqual(input)
    expect(result.contentType).toBe(type)
  })

  it('rejects files exceeding 10 MiB', async () => {
    const file = imageFile(Buffer.alloc(maxRecipeImageBytes + 1), 'image/png')
    await expect(validateRecipeImage(file)).rejects.toMatchObject({
      status: 413,
    })
  })

  it('rejects unsupported, mismatched and corrupt images', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const png = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer()
    await expect(
      validateRecipeImage(imageFile(png, 'image/tiff')),
    ).rejects.toMatchObject({ status: 415 })
    await expect(
      validateRecipeImage(imageFile(png, 'image/jpeg')),
    ).rejects.toMatchObject({ status: 400 })
    await expect(
      validateRecipeImage(imageFile(Buffer.from('invalid'), 'image/png')),
    ).rejects.toBeInstanceOf(RecipeImageError)
    vi.restoreAllMocks()
  })
})
