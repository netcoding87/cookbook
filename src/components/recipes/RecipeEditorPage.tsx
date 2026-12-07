import { useContext, useEffect, useState } from 'react'
import { Button, Container, Stack, Text } from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink, useNavigate } from '@tanstack/react-router'
import { RecipeForm } from './RecipeForm'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'

export function RecipeEditorPage({
  recipeId,
  scope,
}: {
  recipeId?: string
  scope: RecipeScope
}) {
  const cache = useContext(RecipeDraftContext)
  const feedback = useContext(RecipeFeedbackContext)
  if (!cache) throw new Error('Recipe draft context is unavailable')
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const navigate = useNavigate()
  const { data: recipes } = useLiveQuery(scope.collection)
  const [loadResult, setLoadResult] = useState<{
    id: string
    recipe?: Recipe
    error?: string
  } | null>(null)

  useEffect(() => {
    if (!recipeId) {
      setLoadResult(null)
      return
    }

    let active = true
    setLoadResult({ id: recipeId })
    void scope.loadRecipe(recipeId).then(
      (loaded) => {
        if (active) setLoadResult({ id: recipeId, recipe: loaded })
      },
      (cause: unknown) => {
        console.error('Rezept konnte nicht geladen werden:', cause)
        if (active)
          setLoadResult({
            id: recipeId,
            error: 'Das Rezept konnte nicht geladen werden.',
          })
      },
    )
    return () => {
      active = false
    }
  }, [recipeId, scope])

  const currentLoadResult =
    recipeId && loadResult?.id === recipeId ? loadResult : null
  const recipe = currentLoadResult?.recipe
  const loadError = currentLoadResult?.error

  if (recipeId && !recipe && !loadError)
    return (
      <Container maxW="full" px={0}>
        <Text>Rezept wird geladen …</Text>
      </Container>
    )

  if (loadError)
    return (
      <Container maxW="full" px={0}>
        <Stack alignItems="start" gap={4}>
          <Text color="fg.error" role="alert">
            {loadError}
          </Text>
          <Button asChild variant="outline">
            <RouterLink to="/">Zurück zu den Rezepten</RouterLink>
          </Button>
        </Stack>
      </Container>
    )

  return (
    <Container maxW="full" px={0}>
      <RecipeForm
        onCancel={() => {
          cache.current = null
          feedback.setMessage('')
          if (recipeId) {
            void navigate({ to: '/$id', params: { id: recipeId } })
          } else {
            void navigate({ to: '/' })
          }
        }}
        onSaved={() => {
          cache.current = null
          feedback.setMessage('Rezept erfolgreich gespeichert.')
          if (recipeId) {
            void navigate({ to: '/$id', params: { id: recipeId } })
          } else {
            void navigate({ to: '/' })
          }
        }}
        recipe={recipe}
        scope={scope}
        suggestions={Array.from(
          new Set(recipes.flatMap((item) => item.tags ?? [])),
        ).sort()}
      />
    </Container>
  )
}
