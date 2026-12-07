import { createHash } from 'node:crypto'
import Datastore from '@seald-io/nedb'
import sharp from 'sharp'
import { z } from 'zod'
import { recipeSchema } from '../../src/lib/recipe.ts'
import { recipeCategories, recipeUnits } from '../../src/lib/recipe-options.ts'
import {
  maxRecipeImageBytes,
  validateRecipeImage,
} from '../../src/lib/recipe-image.server.ts'

const optionalText = z.string().nullish()
const ingredientSchema = z
  .object({
    amount: optionalText,
    ingredient: z.string(),
    measure: z.string(),
  })
  .strict()
const legacyRecipeSchema = z
  .object({
    _id: z.string().min(1),
    title: z.string(),
    subtitle: optionalText,
    tags: optionalText,
    ranking: z.number().int().min(0).max(5),
    difficulty: z.number().int().min(0).max(2),
    servings: optionalText,
    preparationTime: optionalText,
    cookingTime: optionalText,
    restTime: optionalText,
    preparations: optionalText,
    source: optionalText,
    category: z.string(),
    ingredients: z.array(ingredientSchema).nullish(),
  })
  .strict()
const legacyImageSchema = z
  .object({
    _id: z.string().min(1),
    image: z.string(),
    recipe: z.string().min(1),
  })
  .strict()
const categorySchema = z
  .object({ _id: z.string(), name: z.string(), parent: z.string() })
  .strict()
const unitSchema = z.object({ _id: z.string(), name: z.string() }).strict()

export async function readDatabase(filename) {
  const db = new Datastore({ filename, corruptAlertThreshold: 0 })
  await db.loadDatabaseAsync()
  return db.findAsync({})
}

export function recipeId(userId, legacyId) {
  const bytes = createHash('sha256')
    .update(JSON.stringify(['cookbook-legacy-recipe-v1', userId, legacyId]))
    .digest()
    .subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x80
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

async function pixelDigest(data) {
  const hash = createHash('sha256')
  const pixels = sharp(data, { failOn: 'error', limitInputPixels: false })
    .ensureAlpha()
    .raw()
  for await (const chunk of pixels) hash.update(chunk)
  return hash.digest('hex')
}

async function decodeImage(value) {
  const match =
    /^data:(image\/(?:jpeg|png|gif|webp))(?:;name=[^;]*)?;base64,([A-Za-z0-9+/]*={0,2})$/.exec(
      value,
    )
  if (!match || match[2].length % 4 !== 0) {
    throw new Error('Unsupported or malformed image data URL')
  }
  const data = Buffer.from(match[2], 'base64')
  if (data.toString('base64') !== match[2]) {
    throw new Error('Invalid base64 image data')
  }
  const image = sharp(data, { failOn: 'error', limitInputPixels: false })
  const metadata = await image.metadata()
  const formats = {
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
  }
  const actualType = formats[metadata.format]
  if (!actualType) throw new Error('Unsupported image content')
  const correctedType = actualType !== match[1]
  if (data.length <= maxRecipeImageBytes) {
    return {
      image: await validateRecipeImage(
        new File([data], 'image', { type: actualType }),
      ),
      correctedType,
      compressed: false,
    }
  }
  if ((metadata.pages ?? 1) > 1) {
    throw new Error('Oversized animated images cannot be compressed safely')
  }
  if (metadata.depth !== 'uchar' || metadata.space !== 'srgb') {
    throw new Error('Oversized image color format cannot be compressed safely')
  }
  await image.stats()
  const compressed = await image
    .webp({ lossless: true, exact: true })
    .keepMetadata()
    .toBuffer()
  if (compressed.length > maxRecipeImageBytes) {
    throw new Error('Lossless image compression does not meet the size limit')
  }
  const result = await sharp(compressed).metadata()
  if (
    result.width !== metadata.width ||
    result.height !== metadata.height ||
    (result.orientation ?? 1) !== (metadata.orientation ?? 1) ||
    (metadata.hasProfile && !result.hasProfile)
  ) {
    throw new Error('Image compression did not preserve image properties')
  }
  if ((await pixelDigest(data)) !== (await pixelDigest(compressed))) {
    throw new Error('Image compression changed decoded pixels')
  }
  return {
    image: await validateRecipeImage(
      new File([compressed], 'image', { type: 'image/webp' }),
    ),
    correctedType,
    compressed: true,
  }
}

export async function prepareImport(records, userId) {
  const errors = []
  const categories = new Map()
  const units = new Map([['', null]])
  const images = new Map()
  const recipes = []
  const legacyIds = new Set()
  const report = {
    categoryAliases: 0,
    emptyUnits: 0,
    correctedImageTypes: 0,
    compressedImages: 0,
  }

  for (const raw of records.categories) {
    const parsed = categorySchema.safeParse(raw)
    if (!parsed.success) {
      errors.push('Invalid category record')
      continue
    }
    const item = parsed.data
    const target = recipeCategories.find((category) => category.id === item._id)
    const alias =
      item._id === '7' && item.name === 'Torten' && target?.name === 'Torte'
    if (
      !target ||
      (!alias && target.name !== item.name) ||
      (target.parent ?? '0') !== item.parent
    ) {
      errors.push(`Unmapped category ${item._id}`)
    } else {
      categories.set(item._id, target.id)
      if (alias) report.categoryAliases++
    }
  }
  for (const raw of records.measures) {
    const parsed = unitSchema.safeParse(raw)
    if (!parsed.success) {
      errors.push('Invalid unit record')
      continue
    }
    const item = parsed.data
    const target = recipeUnits.find((unit) => unit.id === item._id)
    if (item._id === '1' && item.name === '') {
      units.set(item._id, null)
    } else if (!target || target.name !== item.name) {
      errors.push(`Unmapped unit ${item._id}`)
    } else {
      units.set(item._id, target.id)
    }
  }
  for (const raw of records.images) {
    const parsed = legacyImageSchema.safeParse(raw)
    if (!parsed.success) {
      errors.push('Invalid image record')
      continue
    }
    const image = parsed.data
    if (images.has(image.recipe)) {
      errors.push(`Multiple images for recipe ${image.recipe}`)
      continue
    }
    images.set(image.recipe, null)
    try {
      const decoded = await decodeImage(image.image)
      images.set(image.recipe, decoded.image)
      if (decoded.correctedType) report.correctedImageTypes++
      if (decoded.compressed) report.compressedImages++
    } catch (error) {
      errors.push(`Invalid image ${image._id}: ${error.message}`)
    }
  }
  for (const raw of records.recipes) {
    const parsed = legacyRecipeSchema.safeParse(raw)
    if (!parsed.success) {
      errors.push(
        `Invalid recipe ${typeof raw._id === 'string' ? raw._id : '(unknown)'}: ${parsed.error.message}`,
      )
      continue
    }
    const source = parsed.data
    legacyIds.add(source._id)
    if (!categories.has(source.category)) {
      errors.push(`Recipe ${source._id}: unknown category ${source.category}`)
      continue
    }
    const missingUnit = source.ingredients?.find(
      (ingredient) => !units.has(ingredient.measure),
    )
    if (missingUnit) {
      errors.push(`Recipe ${source._id}: unknown unit ${missingUnit.measure}`)
      continue
    }
    report.emptyUnits += (source.ingredients ?? []).filter(
      (ingredient) => ingredient.measure === '',
    ).length
    const result = recipeSchema.safeParse({
      id: recipeId(userId, source._id),
      name: source.title,
      subtitle: source.subtitle ?? null,
      tags:
        source.tags
          ?.split(',')
          .map((tag) => tag.trim())
          .filter(Boolean) ?? [],
      category: categories.get(source.category),
      rating: source.ranking === 0 ? null : source.ranking,
      difficulty: ['easy', 'medium', 'hard'][source.difficulty],
      servings: source.servings ?? null,
      preparationTime: source.preparationTime ?? null,
      cookingTime: source.cookingTime ?? null,
      restTime: source.restTime ?? null,
      ingredients: (source.ingredients ?? []).map((ingredient) => ({
        name: ingredient.ingredient,
        amount: ingredient.amount ?? null,
        unit: units.get(ingredient.measure),
      })),
      preparations: source.preparations ?? null,
      source: source.source ?? null,
      hasImage: images.has(source._id),
    })
    if (!result.success) {
      errors.push(`Recipe ${source._id}: ${result.error.message}`)
      continue
    }
    recipes.push({ recipe: result.data, image: images.get(source._id) ?? null })
  }
  for (const id of images.keys()) {
    if (!legacyIds.has(id)) errors.push(`Image references missing recipe ${id}`)
  }
  if (errors.length)
    throw new AggregateError(errors, 'Legacy validation failed')
  if (recipes.length !== records.recipes.length) {
    throw new Error('Recipe count mismatch')
  }
  return { recipes, report }
}
