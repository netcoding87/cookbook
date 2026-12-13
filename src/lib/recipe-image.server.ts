import sharp from 'sharp'

export const maxRecipeImageBytes = 10 * 1024 * 1024
const imageFormats = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
} as const

export class RecipeImageError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export async function validateRecipeImage(file: File) {
  if (file.size > maxRecipeImageBytes) {
    throw new RecipeImageError('Das Rezeptbild ist zu groß.', 413)
  }
  const expectedFormat = Object.entries(imageFormats).find(
    ([type]) => type === file.type,
  )?.[1]
  if (!expectedFormat) {
    throw new RecipeImageError('Nicht unterstütztes Bildformat.', 415)
  }

  const data = Buffer.from(await file.arrayBuffer())
  try {
    const image = sharp(data, { failOn: 'error', limitInputPixels: false })
    const metadata = await image.metadata()
    if (
      metadata.format !== expectedFormat ||
      !metadata.width ||
      !metadata.height
    ) {
      throw new RecipeImageError('Ungültiges Rezeptbild.', 400)
    }
    await image.stats()
  } catch (error) {
    if (error instanceof RecipeImageError) throw error
    console.warn('Rezeptbild konnte nicht geprüft werden:', error)
    throw new RecipeImageError('Ungültiges Rezeptbild.', 400)
  }
  return { data, contentType: file.type }
}

/** Returns the supported content type of image data, or null. */
export async function detectRecipeImageType(data: Buffer) {
  try {
    const { format } = await sharp(data, { failOn: 'error' }).metadata()
    return (
      Object.entries(imageFormats).find(
        ([, imageFormat]) => imageFormat === format,
      )?.[0] ?? null
    )
  } catch {
    return null
  }
}

/** Re-encodes a supported image without its original metadata. */
export async function stripRecipeImageMetadata(
  data: Buffer,
  contentType: string,
) {
  const format = Object.entries(imageFormats).find(
    ([type]) => type === contentType,
  )?.[1]
  if (!format) throw new Error('Unsupported image format')
  return sharp(data, { animated: true, failOn: 'error' })
    .rotate()
    .toFormat(format)
    .toBuffer()
}
