import sharp from 'sharp'
import {
  detectRecipeImageType,
  maxRecipeImageBytes,
} from '@/lib/recipe-image.server'
import { RecipeImportError } from './model'
import type { RecognitionImage } from './recognition-client.server'

/** Long edge vision models process without downscaling further. */
export const maxRecognitionImageEdge = 1568

/**
 * Re-encodes an uploaded photo for recognition: orientation applied, scaled
 * to fit the recognition size, JPEG without any original metadata.
 */
export async function preparePhotoForRecognition(
  data: Buffer,
): Promise<RecognitionImage> {
  if (data.byteLength === 0 || data.byteLength > maxRecipeImageBytes)
    throw new RecipeImportError('invalid-image')
  if (!(await detectRecipeImageType(data)))
    throw new RecipeImportError('invalid-image')
  try {
    const prepared = await sharp(data, { failOn: 'error' })
      .rotate()
      .resize({
        width: maxRecognitionImageEdge,
        height: maxRecognitionImageEdge,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85 })
      .toBuffer()
    return { contentType: 'image/jpeg', data: prepared }
  } catch {
    throw new RecipeImportError('invalid-image')
  }
}
