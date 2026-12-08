import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Button,
  Container,
  Dialog,
  Portal,
  Separator,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink, useNavigate } from '@tanstack/react-router'
import { RecipeContent } from './RecipeContent'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { RecipeSharingControls } from './RecipeSharingControls'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'

export function RecipeViewPage({
  recipeId,
  scope,
}: {
  recipeId: string
  scope: RecipeScope
}) {
  const navigate = useNavigate()
  const feedback = useContext(RecipeFeedbackContext)
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const { message, setMessage } = feedback
  const { data: recipes, isLoading, isError } = useLiveQuery(scope.collection)
  const syncError = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncError,
    () => null,
  )
  const [loadResult, setLoadResult] = useState<{
    id: string
    scope: RecipeScope
    error?: string
  } | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deletingRecipe, setDeletingRecipe] = useState<Recipe | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    setLoadResult(null)
    void scope.loadRecipe(recipeId).then(
      () => {
        if (active) setLoadResult({ id: recipeId, scope })
      },
      (cause: unknown) => {
        console.error('Rezept konnte nicht geladen werden:', cause)
        if (active)
          setLoadResult({
            id: recipeId,
            scope,
            error: 'Das Rezept konnte nicht geladen werden.',
          })
      },
    )
    return () => {
      active = false
    }
  }, [recipeId, scope])

  useEffect(() => {
    if (!dialogOpen) return
    const frame = requestAnimationFrame(() => cancelRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [dialogOpen])

  const currentLoad =
    loadResult?.id === recipeId && loadResult.scope === scope
      ? loadResult
      : null
  const recipe =
    deletingRecipe?.id === recipeId
      ? deletingRecipe
      : recipes.find((item) => item.id === recipeId)
  const loadError =
    currentLoad?.error ??
    syncError ??
    (isError ? 'Das Rezept konnte nicht synchronisiert werden.' : null)
  const backToRecipes = (
    <Button asChild variant="outline">
      <RouterLink onClick={() => setMessage('')} to="/">
        Zurück zu den Rezepten
      </RouterLink>
    </Button>
  )

  if (loadError || (currentLoad && !isLoading && !recipe)) {
    return (
      <Stack alignItems="start" gap={4}>
        <Text color="fg.error" role="alert">
          {loadError ?? 'Das Rezept ist nicht mehr verfügbar.'}
        </Text>
        {backToRecipes}
      </Stack>
    )
  }

  if (!currentLoad || isLoading || !recipe)
    return (
      <Stack alignItems="start" gap={4}>
        {backToRecipes}
        <Text>Rezept wird geladen …</Text>
      </Stack>
    )

  async function deleteRecipe() {
    if (!recipe) return
    setDeleteError('')
    setDeletingRecipe(recipe)
    try {
      await scope.collection.delete(recipe.id).isPersisted.promise
      setMessage('')
      void navigate({ to: '/' })
    } catch (cause) {
      console.error('Rezept konnte nicht gelöscht werden:', cause)
      setDeleteError('Das Rezept konnte nicht gelöscht werden.')
    } finally {
      setDeletingRecipe(null)
      setDialogOpen(false)
    }
  }

  return (
    <Container maxW="full" px={0}>
      <style>{`
        @media print {
          [data-print-hide] { display: none !important; }
          body, [data-print-shell], [data-print-panel] {
            background: white !important;
            color: black !important;
            min-height: 0 !important;
            box-shadow: none !important;
          }
          [data-print-panel] * { color: black !important; }
          [data-print-panel] [data-print-rating],
          [data-print-panel] [data-print-rating] * {
            color: #a15c00 !important;
            print-color-adjust: exact;
          }
          [data-print-badge] {
            background: transparent !important;
            border: 1px solid #718096;
          }
          [data-print-panel] [data-print-difficulty="easy"] {
            color: var(--chakra-colors-green-700) !important;
          }
          [data-print-panel] [data-print-difficulty="medium"] {
            color: var(--chakra-colors-yellow-800) !important;
          }
          [data-print-panel] [data-print-difficulty="hard"] {
            color: var(--chakra-colors-red-700) !important;
          }
          [data-print-difficulty] { border-color: currentColor; }
          [data-print-main] { margin: 0 !important; position: static !important; }
          [data-print-container], [data-print-panel] {
            max-width: none !important;
            padding: 0 !important;
          }
          [data-print-grid] { display: block !important; }
          [data-print-figure] {
            margin: 8mm 0 4mm !important;
            max-width: 100mm;
            break-inside: avoid;
          }
          [data-print-image] {
            align-self: flex-start;
            width: auto !important;
            max-width: 100% !important;
            max-height: 65mm !important;
            margin-block: 0 4mm !important;
            margin-inline: 0 !important;
            object-fit: contain;
            object-position: left;
          }
          h2, h3 { break-after: avoid; }
          li { break-inside: avoid; }
        }
      `}</style>
      <Stack gap={6}>
        {message && (
          <Text data-print-hide role="status">
            {message}
          </Text>
        )}
        {deleteError && (
          <Text color="fg.error" data-print-hide role="alert">
            {deleteError}
          </Text>
        )}
        <RecipeContent
          imageSrc={`/api/recipe-image?id=${encodeURIComponent(recipe.id)}&revision=${recipe.revision}`}
          recipe={recipe}
        />
        <Stack data-print-hide gap={6}>
          <Separator aria-hidden="true" />
          <RecipeSharingControls
            key={recipe.id}
            recipeId={recipe.id}
            scope={scope}
          />
        </Stack>
        <Stack
          alignItems={{ base: 'stretch', md: 'center' }}
          data-print-hide
          direction={{ base: 'column', md: 'row' }}
          gap={2}
          justifyContent="space-between"
          order={{ base: 0, md: -1 }}
        >
          {backToRecipes}
          <Separator aria-hidden="true" hideFrom="md" my={2} />
          <Stack direction={{ base: 'column', md: 'row' }} gap={2}>
            <Button onClick={() => window.print()} variant="outline">
              Drucken / PDF
            </Button>
            <Button asChild>
              <RouterLink
                onClick={() => setMessage('')}
                params={{ id: recipe.id }}
                to="/$id/edit"
              >
                Bearbeiten
              </RouterLink>
            </Button>
            <Dialog.Root
              closeOnEscape={!deletingRecipe}
              closeOnInteractOutside={!deletingRecipe}
              initialFocusEl={() => cancelRef.current}
              onOpenChange={({ open }) => {
                if (!deletingRecipe) setDialogOpen(open)
              }}
              open={dialogOpen}
              role="alertdialog"
            >
              <Dialog.Trigger asChild>
                <Button variant="outline">Löschen</Button>
              </Dialog.Trigger>
              <Portal>
                <Dialog.Backdrop />
                <Dialog.Positioner>
                  <Dialog.Content mx={4}>
                    <Dialog.Header>
                      <Dialog.Title>Rezept löschen?</Dialog.Title>
                    </Dialog.Header>
                    <Dialog.Body>
                      <Dialog.Description>
                        Möchtest du „{recipe.name}“ wirklich löschen? Diese
                        Aktion kann nicht rückgängig gemacht werden.
                      </Dialog.Description>
                    </Dialog.Body>
                    <Dialog.Footer gap={2}>
                      <Dialog.ActionTrigger asChild>
                        <Button
                          data-autofocus
                          disabled={Boolean(deletingRecipe)}
                          ref={cancelRef}
                          variant="outline"
                        >
                          Abbrechen
                        </Button>
                      </Dialog.ActionTrigger>
                      <Button
                        colorPalette="red"
                        disabled={Boolean(deletingRecipe)}
                        onClick={() => void deleteRecipe()}
                      >
                        {deletingRecipe
                          ? 'Rezept wird gelöscht …'
                          : 'Rezept endgültig löschen'}
                      </Button>
                    </Dialog.Footer>
                  </Dialog.Content>
                </Dialog.Positioner>
              </Portal>
            </Dialog.Root>
          </Stack>
        </Stack>
      </Stack>
    </Container>
  )
}
