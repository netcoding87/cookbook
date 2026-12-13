import { and, eq } from 'drizzle-orm'
import { prepareImportedImage } from './image.server'
import type { ImportedRecipe, RecipeImportImage } from './model'
import { db } from '@/db'
import { recipeImage, recipeShare, recipes } from '@/db/schema'

export type SharedRecipeImport = {
  recipe: ImportedRecipe
  image: RecipeImportImage | null
  imageFailed: boolean
}

/** Reads an enabled shared recipe as import data, or null if unavailable. */
export async function loadSharedRecipeImport(
  token: string,
): Promise<SharedRecipeImport | null> {
  const rows = await db
    .select({
      name: recipes.name,
      subtitle: recipes.subtitle,
      tags: recipes.tags,
      category: recipes.category,
      difficulty: recipes.difficulty,
      servings: recipes.servings,
      preparationTime: recipes.preparationTime,
      cookingTime: recipes.cookingTime,
      restTime: recipes.restTime,
      ingredients: recipes.ingredients,
      preparations: recipes.preparations,
      source: recipes.source,
      imageData: recipeImage.data,
    })
    .from(recipeShare)
    .innerJoin(recipes, eq(recipeShare.recipeId, recipes.id))
    .leftJoin(recipeImage, eq(recipeImage.recipeId, recipes.id))
    .where(and(eq(recipeShare.token, token), eq(recipeShare.enabled, true)))
    .limit(1)
  const row = rows.at(0)
  if (!row) return null

  const { imageData, difficulty, ...content } = row
  const image = imageData ? await prepareImportedImage(imageData) : null
  return {
    recipe: {
      ...content,
      difficulty:
        difficulty === 'easy' ||
        difficulty === 'medium' ||
        difficulty === 'hard'
          ? difficulty
          : null,
    },
    image,
    imageFailed: Boolean(imageData) && !image,
  }
}
