import { useEffect, useState } from 'react'
import { Stack, Text } from '@chakra-ui/react'
import { RecipeContent } from './RecipeContent'
import type { Recipe } from '@/lib/recipe'
import { AppHeader, AppPanel, AppShell } from '@/components/AppLayout'
import { recipeSchema } from '@/lib/recipe'

export function SharedRecipePage({ token }: { token: string }) {
  const [result, setResult] = useState<{
    token: string
    recipe?: Recipe
    error?: string
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const url = new URL('/api/shared-recipe', window.location.origin)
        url.searchParams.set('token', token)
        const response = await fetch(url, {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (response.status === 404) {
          if (!controller.signal.aborted)
            setResult({
              token,
              error: 'Das geteilte Rezept ist nicht verfügbar.',
            })
          return
        }
        if (!response.ok) throw new Error('Public recipe request failed')
        const data: unknown = await response.json()
        const recipe = recipeSchema.parse(data)
        if (!controller.signal.aborted) setResult({ token, recipe })
      } catch {
        if (controller.signal.aborted) return
        console.error('Geteiltes Rezept konnte nicht geladen werden.')
        setResult({
          token,
          error: 'Das geteilte Rezept konnte nicht geladen werden.',
        })
      }
    }
    void load()
    return () => controller.abort()
  }, [token])

  const current = result?.token === token ? result : null
  return (
    <AppShell>
      <AppHeader />
      <AppPanel>
        {!current ? (
          <Text>Rezept wird geladen …</Text>
        ) : current.error ? (
          <Text color="fg.error" role="alert">
            {current.error}
          </Text>
        ) : current.recipe ? (
          <Stack gap={6}>
            <RecipeContent
              headingAs="h1"
              imageSrc={`/api/shared-recipe-image?token=${encodeURIComponent(token)}`}
              recipe={current.recipe}
            />
          </Stack>
        ) : null}
      </AppPanel>
    </AppShell>
  )
}
