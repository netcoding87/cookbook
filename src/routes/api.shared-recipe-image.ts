import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import sharp from 'sharp'
import { db } from '@/db'
import { recipeImage, recipeShare } from '@/db/schema'
import {
  shareTokenSchema,
  sharedRecipeHeaders,
  unavailableSharedRecipe,
} from '@/lib/shared-recipe.server'

const formats = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
} as const

export async function getSharedRecipeImage({ request }: { request: Request }) {
  const token = shareTokenSchema.safeParse(
    new URL(request.url).searchParams.get('token'),
  )
  if (!token.success) return unavailableSharedRecipe()
  try {
    const rows = await db
      .select({ data: recipeImage.data, contentType: recipeImage.contentType })
      .from(recipeShare)
      .innerJoin(recipeImage, eq(recipeShare.recipeId, recipeImage.recipeId))
      .where(
        and(eq(recipeShare.token, token.data), eq(recipeShare.enabled, true)),
      )
      .limit(1)
    const image = rows.at(0)
    if (!image) return unavailableSharedRecipe()
    const format = Object.entries(formats).find(
      ([type]) => type === image.contentType,
    )?.[1]
    if (!format) throw new Error('Unsupported stored image format')
    const data = await sharp(image.data, { animated: true, failOn: 'error' })
      .rotate()
      .toFormat(format)
      .toBuffer()
    return new Response(new Uint8Array(data), {
      headers: {
        ...sharedRecipeHeaders,
        'Content-Type': image.contentType,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    console.error('Geteiltes Rezeptbild konnte nicht geladen werden.')
    return Response.json(
      { error: 'Das geteilte Rezeptbild konnte nicht geladen werden.' },
      { status: 500, headers: sharedRecipeHeaders },
    )
  }
}

export const Route = createFileRoute('/api/shared-recipe-image')({
  server: { handlers: { GET: getSharedRecipeImage } },
})
