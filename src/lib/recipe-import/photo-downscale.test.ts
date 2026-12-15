// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipeImportError } from './model'
import {
  downscalePhoto,
  maxUploadPhotoEdge,
  scaledPhotoSize,
} from './photo-downscale'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('scaledPhotoSize', () => {
  it('fits a landscape photo to the long edge', () => {
    expect(scaledPhotoSize(4032, 3024)).toEqual({
      width: maxUploadPhotoEdge,
      height: 1536,
    })
  })

  it('fits a portrait photo to the long edge', () => {
    expect(scaledPhotoSize(3000, 4000)).toEqual({
      width: 1536,
      height: maxUploadPhotoEdge,
    })
  })

  it('does not enlarge small photos', () => {
    expect(scaledPhotoSize(800, 600)).toEqual({ width: 800, height: 600 })
  })
})

describe('downscalePhoto', () => {
  it('reports a file the browser cannot decode as an invalid image', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi
        .fn()
        .mockRejectedValue(new DOMException('decode', 'InvalidStateError')),
    )
    await expect(downscalePhoto(new Blob(['x']))).rejects.toMatchObject({
      code: 'invalid-image',
    })
    await expect(downscalePhoto(new Blob(['x']))).rejects.toBeInstanceOf(
      RecipeImportError,
    )
  })

  it('draws the decoded photo at the scaled size as JPEG', async () => {
    const close = vi.fn()
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 4096, height: 2048, close }),
    )
    const drawImage = vi.fn()
    const context = { drawImage, fillRect: vi.fn(), fillStyle: '' }
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
      toBlob: (callback: (blob: Blob) => void, type: string) =>
        callback(new Blob(['jpeg'], { type })),
    }
    const createElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((name: string) =>
      name === 'canvas'
        ? (canvas as unknown as HTMLCanvasElement)
        : createElement(name),
    )

    const blob = await downscalePhoto(new Blob(['photo']))
    expect(blob.type).toBe('image/jpeg')
    expect([canvas.width, canvas.height]).toEqual([2048, 1024])
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2048, 1024)
    expect(close).toHaveBeenCalled()
  })
})
