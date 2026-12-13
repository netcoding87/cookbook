import { RecipeImportError } from './model'
import type { ImportedRecipe, RecipeImportDraft } from './model'
import { recipeSchema } from '@/lib/recipe'
import { sanitizeRecipePreparation } from '@/lib/recipe-preparation'

const importDraftSchema = recipeSchema.omit({
  id: true,
  revision: true,
  hasImage: true,
})

function text(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/** Normalizes imported data and validates it against the recipe model. */
export function toRecipeImportDraft(
  imported: ImportedRecipe,
): RecipeImportDraft {
  const name = text(imported.name)
  if (!name) throw new RecipeImportError('unsupported')

  const tags = [
    ...new Set((imported.tags ?? []).map((tag) => tag.trim()).filter(Boolean)),
  ]
  const ingredients = (imported.ingredients ?? [])
    .map((ingredient) => ({
      name: ingredient.name.trim(),
      amount: text(ingredient.amount),
      unit: ingredient.unit ?? null,
    }))
    .filter((ingredient) => ingredient.name)
  const preparations = imported.preparations
    ? text(sanitizeRecipePreparation(imported.preparations))
    : null

  const result = importDraftSchema.safeParse({
    name,
    subtitle: text(imported.subtitle),
    tags,
    category: imported.category ?? null,
    rating: null,
    difficulty: imported.difficulty ?? null,
    servings: text(imported.servings),
    preparationTime: text(imported.preparationTime),
    cookingTime: text(imported.cookingTime),
    restTime: text(imported.restTime),
    ingredients,
    preparations,
    source: text(imported.source),
  })
  if (!result.success) throw new RecipeImportError('unsupported')
  return result.data
}
