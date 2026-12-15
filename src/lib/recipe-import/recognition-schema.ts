import { z } from 'zod'

/** Structured answer the recognition model must return for one photo. */
export const recognizedRecipeSchema = z.strictObject({
  recipeFound: z.boolean(),
  name: z.string().nullable(),
  subtitle: z.string().nullable(),
  servings: z.string().nullable(),
  /** ISO 8601 durations such as `PT20M`. */
  preparationTime: z.string().nullable(),
  cookingTime: z.string().nullable(),
  restTime: z.string().nullable(),
  /** One ingredient per entry, as printed, for example `200 g Mehl`. */
  ingredients: z.array(z.string()),
  /** Preparation steps in their original order. */
  steps: z.array(z.string()),
})

export type RecognizedRecipe = z.infer<typeof recognizedRecipeSchema>

/** JSON schema for a strict `response_format` of the recognition request. */
export function recognizedRecipeJsonSchema() {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(
    recognizedRecipeSchema,
  )
  return schema
}
