import { z } from 'zod'
import { recipeCategories, recipeUnits } from './recipe-options'

const categoryIds = new Set<string>(recipeCategories.map((item) => item.id))
const unitIds = new Set<string>(recipeUnits.map((item) => item.id))

const ingredientSchema = z.object({
  name: z.string().trim().min(1, 'Bitte eine Zutat eingeben.'),
  amount: z.string().nullable(),
  unit: z
    .string()
    .refine((unit) => unitIds.has(unit), 'Ungültige Einheit.')
    .nullable(),
})

export type RecipeIngredient = z.infer<typeof ingredientSchema>

export const recipeSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, 'Bitte einen Rezeptnamen eingeben.'),
  subtitle: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  category: z
    .string()
    .refine((category) => categoryIds.has(category), 'Ungültige Kategorie.')
    .nullable()
    .optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).nullable().optional(),
  servings: z.string().nullable().optional(),
  preparationTime: z.string().nullable().optional(),
  cookingTime: z.string().nullable().optional(),
  restTime: z.string().nullable().optional(),
  ingredients: z.array(ingredientSchema).optional(),
  preparations: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  revision: z.number().int().positive().optional(),
  hasImage: z.boolean().optional(),
})

export type Recipe = z.infer<typeof recipeSchema>
