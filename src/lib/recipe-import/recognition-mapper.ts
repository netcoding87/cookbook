import { formatIsoDuration } from './duration'
import { parseIngredient } from './ingredients'
import { toRecipeImportDraft } from './mapper'
import { RecipeImportError } from './model'
import { orderedStepList } from './preparation-html'
import type { ImportedRecipe, RecipeImportDraft } from './model'
import type { RecognizedRecipe } from './recognition-schema'

function lines(values: Array<string>) {
  return values.map((value) => value.trim()).filter(Boolean)
}

/** Maps a recognized recipe onto imported recipe data. */
export function toImportedRecipe(recognized: RecognizedRecipe): ImportedRecipe {
  const name = recognized.name?.trim()
  if (!recognized.recipeFound)
    throw new RecipeImportError('no-recipe', 'model reported no recipe')
  if (!name) throw new RecipeImportError('no-recipe', 'model returned no name')

  return {
    name,
    subtitle: recognized.subtitle,
    servings: recognized.servings,
    preparationTime: formatIsoDuration(recognized.preparationTime),
    cookingTime: formatIsoDuration(recognized.cookingTime),
    restTime: formatIsoDuration(recognized.restTime),
    ingredients: lines(recognized.ingredients)
      .map(parseIngredient)
      .filter((ingredient) => ingredient !== null),
    preparations: orderedStepList(lines(recognized.steps)) || null,
    source: null,
  }
}

/** Validates a recognized recipe as a draft for the recipe form. */
export function toRecognizedRecipeDraft(
  recognized: RecognizedRecipe,
): RecipeImportDraft {
  try {
    return toRecipeImportDraft(toImportedRecipe(recognized))
  } catch (error) {
    if (error instanceof RecipeImportError && error.code === 'unsupported')
      throw new RecipeImportError(
        'no-recipe',
        'recognized recipe failed validation',
      )
    throw error
  }
}
