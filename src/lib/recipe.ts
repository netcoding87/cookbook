import { z } from 'zod'

export const recipeSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, 'Bitte einen Rezeptnamen eingeben.'),
})
