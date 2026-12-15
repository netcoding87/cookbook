import { RecipeImportError } from './model'

/** Long edge of photos sent from the browser. */
export const maxUploadPhotoEdge = 2048
const jpegQuality = 0.85

/** Scales dimensions to fit the long edge without enlarging them. */
export function scaledPhotoSize(
  width: number,
  height: number,
  maxEdge = maxUploadPhotoEdge,
) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', jpegQuality),
  )
}

/**
 * Decodes a photo in the browser, applies its orientation, and re-encodes it
 * as a smaller JPEG. Decoding drops EXIF data such as the location, and
 * formats the browser can read, such as HEIC on Safari, become JPEG.
 */
export async function downscalePhoto(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new RecipeImportError('invalid-image')
  }
  try {
    const { width, height } = scaledPhotoSize(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new RecipeImportError('invalid-image')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    const blob = await canvasBlob(canvas)
    if (!blob) throw new RecipeImportError('invalid-image')
    return blob
  } finally {
    bitmap.close()
  }
}
