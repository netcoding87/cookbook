import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { recipeShare, recipes } from '@/db/schema'
import { sharedRecipeHeaders } from './shared-recipe-headers'
import { shareTokenSchema } from './share-token'
import { serializeJsonLd, toSchemaOrgRecipe } from './recipe-structured-data'

export { sharedRecipeHeaders } from './shared-recipe-headers'
export { shareTokenSchema } from './share-token'

export async function getEnabledSharedRecipeName(value: unknown) {
  const token = shareTokenSchema.safeParse(value)
  if (!token.success) return null

  const rows = await db
    .select({ name: recipes.name })
    .from(recipeShare)
    .innerJoin(recipes, eq(recipeShare.recipeId, recipes.id))
    .where(
      and(eq(recipeShare.token, token.data), eq(recipeShare.enabled, true)),
    )
    .limit(1)

  return rows.at(0)?.name ?? null
}

/** Reads the publicly visible content of an enabled shared recipe. */
export async function getEnabledSharedRecipe(token: string) {
  const rows = await db
    .select({
      name: recipes.name,
      subtitle: recipes.subtitle,
      tags: recipes.tags,
      category: recipes.category,
      servings: recipes.servings,
      preparationTime: recipes.preparationTime,
      cookingTime: recipes.cookingTime,
      ingredients: recipes.ingredients,
      preparations: recipes.preparations,
      source: recipes.source,
      hasImage: recipes.hasImage,
    })
    .from(recipeShare)
    .innerJoin(recipes, eq(recipeShare.recipeId, recipes.id))
    .where(and(eq(recipeShare.token, token), eq(recipeShare.enabled, true)))
    .limit(1)

  return rows.at(0) ?? null
}

function sharedImageUrl(token: string, publicOrigin: string | undefined) {
  if (!publicOrigin) return null
  try {
    const url = new URL('/api/shared-recipe-image', publicOrigin)
    url.searchParams.set('token', token)
    return url.href
  } catch {
    return null
  }
}

/**
 * Resolves the title and schema.org structured data of a shared recipe page.
 * Structured data is only returned for an enabled share.
 */
export async function resolveSharedRecipeMetadata(
  value: unknown,
  publicOrigin = process.env.BETTER_AUTH_URL,
) {
  try {
    const token = shareTokenSchema.safeParse(value)
    const recipe = token.success
      ? await getEnabledSharedRecipe(token.data)
      : null
    if (!recipe || !token.success) return { status: 'unavailable' as const }

    const imageUrl = recipe.hasImage
      ? sharedImageUrl(token.data, publicOrigin)
      : null
    return {
      status: 'available' as const,
      recipeName: recipe.name,
      structuredData: serializeJsonLd(toSchemaOrgRecipe(recipe, { imageUrl })),
    }
  } catch {
    console.error('Geteiltes Rezept konnte nicht geladen werden.')
    return { status: 'error' as const }
  }
}

export function unavailableSharedRecipe() {
  return Response.json(
    { error: 'Das geteilte Rezept ist nicht verfügbar.' },
    { status: 404, headers: sharedRecipeHeaders },
  )
}
