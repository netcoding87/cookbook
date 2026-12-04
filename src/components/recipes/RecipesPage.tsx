import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Box,
  Button,
  Container,
  Dialog,
  Heading,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink } from '@tanstack/react-router'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeScope } from '@/db/collections'

function DeleteRecipeAction({
  onDelete,
  recipeName,
}: {
  onDelete: () => Promise<void>
  recipeName: string
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => cancelRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])

  async function confirmDelete() {
    setPending(true)
    try {
      await onDelete()
    } finally {
      setPending(false)
      setOpen(false)
    }
  }

  return (
    <Dialog.Root
      closeOnEscape={!pending}
      closeOnInteractOutside={!pending}
      initialFocusEl={() => cancelRef.current}
      onOpenChange={({ open: nextOpen }) => {
        if (!pending) setOpen(nextOpen)
      }}
      open={open}
      role="alertdialog"
    >
      <Dialog.Trigger asChild>
        <Button
          aria-label={`${recipeName} löschen`}
          size="sm"
          variant="outline"
        >
          Löschen
        </Button>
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
                Möchtest du „{recipeName}“ wirklich löschen? Diese Aktion kann
                nicht rückgängig gemacht werden.
              </Dialog.Description>
            </Dialog.Body>
            <Dialog.Footer gap={2}>
              <Dialog.ActionTrigger asChild>
                <Button
                  data-autofocus
                  disabled={pending}
                  ref={cancelRef}
                  variant="outline"
                >
                  Abbrechen
                </Button>
              </Dialog.ActionTrigger>
              <Button
                colorPalette="red"
                disabled={pending}
                onClick={() => void confirmDelete()}
              >
                {pending
                  ? 'Rezept wird gelöscht …'
                  : 'Rezept endgültig löschen'}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}

export function RecipesPage({ scope }: { scope: RecipeScope }) {
  const recipesCollection = scope.collection
  const { data: recipes, isLoading, isError } = useLiveQuery(recipesCollection)
  const syncError = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncError,
    () => null,
  )
  const feedback = useContext(RecipeFeedbackContext)
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const [error, setError] = useState('')

  async function deleteRecipe(id: string) {
    setError('')
    try {
      await recipesCollection.delete(id).isPersisted.promise
    } catch (cause) {
      console.error('Rezept konnte nicht gelöscht werden:', cause)
      setError('Das Rezept konnte nicht gelöscht werden.')
    }
  }

  return (
    <Container maxW="full" px={0}>
      <Stack gap={8}>
        <Text color="fg.muted">Deine Rezepte an einem Ort.</Text>
        <Button
          alignSelf="start"
          asChild
          disabled={isLoading || isError || Boolean(syncError)}
        >
          <RouterLink
            onClick={() => {
              feedback.setMessage('')
              setError('')
            }}
            to="/new"
          >
            Rezept anlegen
          </RouterLink>
        </Button>
        {feedback.message && <Text role="status">{feedback.message}</Text>}
        {error && (
          <Text color="fg.error" role="alert">
            {error}
          </Text>
        )}
        <Box as="section">
          <Heading as="h2" mb={4} size="lg">
            Rezepte
          </Heading>
          {isLoading && !syncError && <Text>Rezepte werden geladen …</Text>}
          {(isError || syncError) && (
            <Text color="fg.error" role="alert">
              {syncError ?? 'Rezepte konnten nicht geladen werden.'}
            </Text>
          )}
          {!isLoading && !isError && !syncError && recipes.length === 0 && (
            <Text>Noch keine Rezepte vorhanden.</Text>
          )}
          <Stack as="ul" gap={3} listStyleType="none">
            {!isError &&
              !syncError &&
              recipes.map((recipe) => (
                <Box
                  as="li"
                  borderWidth="1px"
                  key={recipe.id}
                  p={4}
                  rounded="md"
                >
                  <Stack
                    alignItems={{ base: 'start', md: 'center' }}
                    direction={{ base: 'column', md: 'row' }}
                    justifyContent="space-between"
                  >
                    <Text overflowWrap="anywhere">{recipe.name}</Text>
                    <Stack direction="row">
                      <Button asChild size="sm" variant="outline">
                        <RouterLink
                          onClick={() => {
                            feedback.setMessage('')
                            setError('')
                          }}
                          params={{ id: recipe.id }}
                          to="/$id/edit"
                        >
                          Bearbeiten
                        </RouterLink>
                      </Button>
                      <DeleteRecipeAction
                        onDelete={() => deleteRecipe(recipe.id)}
                        recipeName={recipe.name}
                      />
                    </Stack>
                  </Stack>
                </Box>
              ))}
          </Stack>
        </Box>
      </Stack>
    </Container>
  )
}
