import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Alert,
  Button,
  Container,
  Dialog,
  Group,
  IconButton,
  Menu,
  Portal,
  Separator,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink, useNavigate } from '@tanstack/react-router'
import { LuChevronDown, LuPrinter, LuTrash2 } from 'react-icons/lu'
import { RecipeContent } from './RecipeContent'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { useRecipeOverviewSearchMemory } from './RecipeOverviewSearchContext'
import { RecipeSharingControls } from './RecipeSharingControls'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import {
  RecipeSyncPendingError,
  initialRecipeSyncStatus,
  syncBlockedMessage,
  syncPendingDeletedMessage,
} from '@/db/collections'
import { FormActions } from '@/components/FormActions'

export function RecipeViewPage({
  recipeId,
  scope,
}: {
  recipeId: string
  scope: RecipeScope
}) {
  const navigate = useNavigate()
  const overviewSearchMemory = useRecipeOverviewSearchMemory()
  const feedback = useContext(RecipeFeedbackContext)
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const { message, setMessage } = feedback
  const { data: recipes, isLoading, isError } = useLiveQuery(scope.collection)
  const syncStatus = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncStatus,
    () => initialRecipeSyncStatus,
  )
  const [loadResult, setLoadResult] = useState<{
    id: string
    scope: RecipeScope
    error?: string
  } | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [deleteError, setDeleteError] = useState('')
  const [deletingRecipe, setDeletingRecipe] = useState<Recipe | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const syncFailed = syncStatus.failed || isError
  const staleReadable = syncFailed && syncStatus.synced
  // Once the session's recipes are synchronized, the collection is
  // authoritative; a separate request is only needed before that, e.g. when
  // the recipe is opened directly.
  const sessionSynced = syncStatus.synced && !syncFailed

  useEffect(() => {
    if (sessionSynced) return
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
  }, [recipeId, scope, loadAttempt, sessionSynced])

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
  const backToRecipes = (
    <Button asChild variant="outline">
      <RouterLink
        onClick={() => setMessage('')}
        search={overviewSearchMemory.current}
        to="/"
      >
        Zurück zu den Rezepten
      </RouterLink>
    </Button>
  )

  if (syncFailed && !(staleReadable && recipe)) {
    if (staleReadable && isLoading)
      return (
        <Stack alignItems="start" gap={4}>
          {backToRecipes}
          <Loading label="Rezept wird geladen …" />
        </Stack>
      )
    return (
      <ErrorState
        action={backToRecipes}
        category="connection"
        description="Das Rezept kann gerade nicht synchronisiert werden. Die Verbindung wird automatisch erneut versucht."
        title="Das Rezept kann nicht geladen werden."
      />
    )
  }

  if (!staleReadable && !sessionSynced && currentLoad?.error) {
    return (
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
    )
  }

  if (
    !staleReadable &&
    (sessionSynced || currentLoad) &&
    !isLoading &&
    !recipe
  ) {
    return (
      <ErrorState
        action={backToRecipes}
        category="unavailable"
        description="Das Rezept wurde gelöscht oder ist nicht mehr verfügbar."
        title="Das Rezept ist nicht mehr verfügbar."
      />
    )
  }

  if (
    (!staleReadable && !sessionSynced && (!currentLoad || isLoading)) ||
    !recipe
  )
    return (
      <Stack alignItems="start" gap={4}>
        {backToRecipes}
        <Loading label="Rezept wird geladen …" />
      </Stack>
    )

  async function deleteRecipe() {
    if (!recipe) return
    setDeleteError('')
    if (scope.getSyncStatus().failed) {
      setDeleteError(syncBlockedMessage)
      setDialogOpen(false)
      return
    }
    setDeletingRecipe(recipe)
    try {
      let syncPending = false
      try {
        await scope.deleteRecipe(recipe.id)
      } catch (cause) {
        // The server deleted the recipe; only its synchronization is late.
        if (!(cause instanceof RecipeSyncPendingError)) throw cause
        syncPending = true
      }
      setMessage(syncPending ? syncPendingDeletedMessage : '')
      void navigate({ to: '/', search: overviewSearchMemory.current })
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
        {syncFailed && (
          <Alert.Root data-print-hide role="alert" status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                Dieses Rezept ist möglicherweise nicht aktuell.
              </Alert.Title>
              <Alert.Description>
                Die Synchronisierung ist unterbrochen und wird automatisch
                fortgesetzt; solange sind keine Änderungen möglich.
              </Alert.Description>
            </Alert.Content>
          </Alert.Root>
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
          <Separator aria-hidden="true" hideFrom="md" my={2} />
          {backToRecipes}
          <Menu.Root
            onSelect={({ value }) => {
              if (value === 'print') window.print()
              if (value === 'delete' && !syncFailed) setDialogOpen(true)
            }}
            positioning={{ placement: 'bottom-end' }}
          >
            <Group attached width={{ base: 'full', md: 'auto' }}>
              <Button asChild flex={{ base: '1', md: 'initial' }}>
                <RouterLink
                  aria-disabled={syncFailed}
                  data-disabled={syncFailed ? '' : undefined}
                  onClick={(event) => {
                    if (syncFailed) {
                      event.preventDefault()
                      return
                    }
                    setMessage('')
                  }}
                  params={{ id: recipe.id }}
                  // Load the editor's code while the recipe is read, so
                  // editing does not wait for it.
                  preload="render"
                  tabIndex={syncFailed ? -1 : undefined}
                  to="/$id/edit"
                >
                  Bearbeiten
                </RouterLink>
              </Button>
              <Menu.Trigger asChild>
                <IconButton
                  aria-label="Weitere Aktionen"
                  borderStartColor="whiteAlpha.500"
                  ref={menuTriggerRef}
                >
                  <LuChevronDown aria-hidden="true" />
                </IconButton>
              </Menu.Trigger>
            </Group>
            <Portal>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.Item value="print">
                    <LuPrinter aria-hidden="true" />
                    Drucken / PDF
                  </Menu.Item>
                  <Menu.Separator />
                  <Menu.Item
                    _hover={{ bg: 'bg.error', color: 'fg.error' }}
                    color="fg.error"
                    disabled={syncFailed}
                    value="delete"
                  >
                    <LuTrash2 aria-hidden="true" />
                    Löschen
                  </Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
          <Dialog.Root
            closeOnEscape={!deletingRecipe}
            closeOnInteractOutside={!deletingRecipe}
            finalFocusEl={() => menuTriggerRef.current}
            initialFocusEl={() => cancelRef.current}
            onOpenChange={({ open }) => {
              if (!deletingRecipe) setDialogOpen(open)
            }}
            open={dialogOpen}
            role="alertdialog"
          >
            <Portal>
              <Dialog.Backdrop />
              <Dialog.Positioner>
                <Dialog.Content mx={4}>
                  <Dialog.Header>
                    <Dialog.Title>Rezept löschen?</Dialog.Title>
                  </Dialog.Header>
                  <Dialog.Body>
                    <Dialog.Description>
                      Möchtest du „{recipe.name}“ wirklich löschen? Diese Aktion
                      kann nicht rückgängig gemacht werden.
                    </Dialog.Description>
                  </Dialog.Body>
                  <Dialog.Footer>
                    <FormActions>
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
                        loading={Boolean(deletingRecipe)}
                        loadingText="Rezept wird gelöscht …"
                        onClick={() => void deleteRecipe()}
                      >
                        Rezept endgültig löschen
                      </Button>
                    </FormActions>
                  </Dialog.Footer>
                </Dialog.Content>
              </Dialog.Positioner>
            </Portal>
          </Dialog.Root>
        </Stack>
      </Stack>
    </Container>
  )
}
