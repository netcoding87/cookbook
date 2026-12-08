import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { recipeShare, recipes } from '@/db/schema'
import {
  shareTokenSchema,
  sharedRecipeHeaders,
  unavailableSharedRecipe,
} from '@/lib/shared-recipe.server'

export async function getSharedRecipe({ request }: { request: Request }) {
  const token = shareTokenSchema.safeParse(
    new URL(request.url).searchParams.get('token'),
  )
  if (!token.success) return unavailableSharedRecipe()
  try {
    const rows = await db
      .select({
        id: recipes.id,
        name: recipes.name,
        subtitle: recipes.subtitle,
        tags: recipes.tags,
        category: recipes.category,
        rating: recipes.rating,
        difficulty: recipes.difficulty,
        servings: recipes.servings,
        preparationTime: recipes.preparationTime,
        cookingTime: recipes.cookingTime,
        restTime: recipes.restTime,
        ingredients: recipes.ingredients,
        preparations: recipes.preparations,
        source: recipes.source,
        revision: recipes.revision,
        hasImage: recipes.hasImage,
      })
      .from(recipeShare)
      .innerJoin(recipes, eq(recipeShare.recipeId, recipes.id))
      .where(
        and(eq(recipeShare.token, token.data), eq(recipeShare.enabled, true)),
      )
      .limit(1)
    const recipe = rows.at(0)
    if (!recipe) return unavailableSharedRecipe()
    return Response.json(recipe, { headers: sharedRecipeHeaders })
  } catch {
    console.error('Geteiltes Rezept konnte nicht geladen werden.')
    return Response.json(
      { error: 'Das geteilte Rezept konnte nicht geladen werden.' },
      { status: 500, headers: sharedRecipeHeaders },
    )
  }
}

export const Route = createFileRoute('/api/shared-recipe')({
  server: { handlers: { GET: getSharedRecipe } },
})
