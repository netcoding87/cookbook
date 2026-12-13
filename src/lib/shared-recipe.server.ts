import { and, eq } from 'drizzle-orm'
import { sharedRecipeHeaders } from './shared-recipe-headers'
import { shareTokenSchema } from './share-token'
import { db } from '@/db'
import { recipeShare, recipes } from '@/db/schema'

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

export async function resolveSharedRecipeMetadata(value: unknown) {
  try {
    const recipeName = await getEnabledSharedRecipeName(value)
    return recipeName
      ? { status: 'available' as const, recipeName }
      : { status: 'unavailable' as const }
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
