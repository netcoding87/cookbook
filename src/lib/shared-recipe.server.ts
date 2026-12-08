import { z } from 'zod'

export const shareTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

export const sharedRecipeHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
}

export function unavailableSharedRecipe() {
  return Response.json(
    { error: 'Das geteilte Rezept ist nicht verfügbar.' },
    { status: 404, headers: sharedRecipeHeaders },
  )
}
