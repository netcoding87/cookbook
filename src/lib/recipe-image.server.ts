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
