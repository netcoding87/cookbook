import { useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { Button, Container, Separator, Stack } from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink, useNavigate } from '@tanstack/react-router'
import { RecipeForm } from './RecipeForm'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { useRecipeOverviewSearchMemory } from './RecipeOverviewSearchContext'
import { RecipeImportSection } from './RecipeImport'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import {
  initialRecipeSyncStatus,
  syncPendingSavedMessage,
} from '@/db/collections'

export function RecipeEditorPage({
  photoImportEnabled = false,
  recipeId,
  scope,
}: {
  photoImportEnabled?: boolean
  recipeId?: string
  scope: RecipeScope
}) {
  const cache = useContext(RecipeDraftContext)
  const feedback = useContext(RecipeFeedbackContext)
  if (!cache) throw new Error('Recipe draft context is unavailable')
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const navigate = useNavigate()
  const overviewSearchMemory = useRecipeOverviewSearchMemory()
  const { data: recipes, isError } = useLiveQuery(scope.collection)
  const syncStatus = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncStatus,
    () => initialRecipeSyncStatus,
  )
  const [loadResult, setLoadResult] = useState<{
    id: string
    recipe?: Recipe
    error?: string
  } | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  // Remounts the form so it reads a freshly imported draft.
  const [formKey, setFormKey] = useState(0)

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
  }, [recipeId, scope, loadAttempt])

  const syncFailed = syncStatus.failed || isError
  const savedDraft = cache.current
  const openDraft =
    savedDraft != null &&
    (recipeId ? savedDraft.recipe?.id === recipeId : !savedDraft.recipe)
      ? savedDraft
      : null
  const currentLoadResult =
    recipeId && loadResult?.id === recipeId ? loadResult : null
  const recipe = currentLoadResult?.recipe ?? openDraft?.recipe
  const loadError = recipe ? undefined : currentLoadResult?.error
  const backToRecipes = (
    <Button asChild variant="outline">
      <RouterLink search={overviewSearchMemory.current} to="/">
        Zurück zu den Rezepten
      </RouterLink>
    </Button>
  )

  if (syncFailed && !openDraft)
    return (
      <Container maxW="full" px={0}>
        <ErrorState
          action={backToRecipes}
          category="connection"
          description="Rezepte werden gerade nicht synchronisiert. Solange können keine Änderungen begonnen werden."
          title={
            recipeId
              ? 'Das Rezept kann gerade nicht bearbeitet werden.'
              : 'Es kann gerade kein Rezept angelegt werden.'
          }
        />
      </Container>
    )

  if (recipeId && !recipe && !loadError)
    return <Loading label="Rezept wird geladen …" />

  if (loadError)
    return (
      <Container maxW="full" px={0}>
        <ErrorState
          action={
            <Stack direction={{ base: 'column', md: 'row' }} gap={2}>
              <Button
                onClick={() => {
                  setLoadResult(null)
                  setLoadAttempt((attempt) => attempt + 1)
                }}
              >
                Erneut versuchen
              </Button>
              {backToRecipes}
            </Stack>
          }
          category="unexpected"
          description="Beim Laden des Rezepts ist ein Fehler aufgetreten."
          title="Das Rezept konnte nicht geladen werden."
        />
      </Container>
    )

  return (
    <Container maxW="full" px={0}>
      {!recipeId && (
        <Stack gap={4} mb={6}>
          <RecipeImportSection
            onImported={() => setFormKey((key) => key + 1)}
            photoImportEnabled={photoImportEnabled}
            scope={scope}
          />
          <Separator aria-hidden="true" />
        </Stack>
      )}
      <RecipeForm
        key={formKey}
        onCancel={() => {
          cache.current = null
          feedback.setMessage('')
          if (recipeId) {
            void navigate({ to: '/$id', params: { id: recipeId } })
          } else {
            void navigate({ to: '/', search: overviewSearchMemory.current })
          }
        }}
        onSaved={({ pending }) => {
          cache.current = null
          feedback.setMessage(
            pending
              ? syncPendingSavedMessage
              : 'Rezept erfolgreich gespeichert.',
          )
          if (recipeId) {
            void navigate({ to: '/$id', params: { id: recipeId } })
          } else {
            void navigate({ to: '/', search: overviewSearchMemory.current })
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
