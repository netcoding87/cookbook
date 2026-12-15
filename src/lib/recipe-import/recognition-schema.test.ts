import { describe, expect, it } from 'vitest'
import {
  recognizedRecipeJsonSchema,
  recognizedRecipeSchema,
} from './recognition-schema'

describe('recognizedRecipeJsonSchema', () => {
  it('is strict: every field is required and no others are allowed', () => {
    const schema = recognizedRecipeJsonSchema()
    expect(schema).not.toHaveProperty('$schema')
    expect(schema.type).toBe('object')
    expect(schema.additionalProperties).toBe(false)
    expect([...(schema.required ?? [])].sort()).toEqual(
      Object.keys(schema.properties ?? {}).sort(),
    )
    expect(schema.properties?.name).toEqual({ type: ['string', 'null'] })
  })
})

describe('recognizedRecipeSchema', () => {
  it('rejects additional fields', () => {
    expect(
      recognizedRecipeSchema.safeParse({
        recipeFound: true,
        name: 'Kuchen',
        subtitle: null,
        servings: null,
        preparationTime: null,
        cookingTime: null,
        restTime: null,
        ingredients: [],
        steps: [],
        script: 'alert(1)',
      }).success,
    ).toBe(false)
  })
})
