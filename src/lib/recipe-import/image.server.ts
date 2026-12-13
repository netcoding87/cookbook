import { safeFetch } from './fetcher.server'
import type { SafeFetchOptions } from './fetcher.server'
import type { RecipeImportImage } from './model'
import {
  detectRecipeImageType,
  maxRecipeImageBytes,
  stripRecipeImageMetadata,
  validateRecipeImage,
} from '@/lib/recipe-image.server'

const imageAccept = 'image/webp,image/jpeg,image/png,image/gif;q=0.9,*/*;q=0.1'

/** Validates image data and returns it without metadata, or null. */
export async function prepareImportedImage(
  data: Buffer,
): Promise<RecipeImportImage | null> {
  if (data.byteLength > maxRecipeImageBytes) return null
  const contentType = await detectRecipeImageType(data)
  if (!contentType) return null
  try {
    await validateRecipeImage(
      new File([new Uint8Array(data)], 'recipe-image', { type: contentType }),
    )
    const stripped = await stripRecipeImageMetadata(data, contentType)
    return { contentType, data: stripped.toString('base64') }
  } catch {
    return null
  }
}

/** Downloads a recipe image; failures return null instead of failing. */
export async function importRecipeImage(
  url: string,
  options: Partial<SafeFetchOptions> = {},
): Promise<RecipeImportImage | null> {
  try {
    const { body } = await safeFetch(url, {
      accept: imageAccept,
      maxBytes: maxRecipeImageBytes,
      ...options,
    })
    return await prepareImportedImage(body)
  } catch {
    return null
  }
}
