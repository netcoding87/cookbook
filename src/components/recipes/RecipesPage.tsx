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
  Checkbox,
  Container,
  Dialog,
  Field,
  Heading,
  Image,
  NativeSelect,
  Portal,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink } from '@tanstack/react-router'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeScope } from '@/db/collections'
import { recipeCategories } from '@/lib/recipe-options'

function getCategoryAndDescendantIds(categoryId: string) {
  const categoryIds = new Set([categoryId])
  let hasNewDescendant = true

  while (hasNewDescendant) {
    hasNewDescendant = false
    for (const category of recipeCategories) {
      if (
        category.parent &&
        categoryIds.has(category.parent) &&
        !categoryIds.has(category.id)
      ) {
        categoryIds.add(category.id)
        hasNewDescendant = true
      }
    }
  }

  return categoryIds
}

const difficultyLabels = {
  easy: 'Einfach',
  medium: 'Mittel',
  hard: 'Schwer',
} as const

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
  const [view, setView] = useState<'tiles' | 'list'>('tiles')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [minimumRatingFilter, setMinimumRatingFilter] = useState('')
  const [selectedTags, setSelectedTags] = useState<Array<string>>([])
  const availableTags = [
    ...new Set(recipes.flatMap((recipe) => recipe.tags ?? [])),
  ].sort((first, second) => first.localeCompare(second))
  const matchingCategoryIds = categoryFilter
    ? getCategoryAndDescendantIds(categoryFilter)
    : null
  const visibleRecipes = recipes.filter(
    (recipe) =>
      (!matchingCategoryIds ||
        matchingCategoryIds.has(recipe.category ?? '')) &&
      (!difficultyFilter || recipe.difficulty === difficultyFilter) &&
      (!minimumRatingFilter ||
        (recipe.rating != null &&
          recipe.rating >= Number(minimumRatingFilter))) &&
      selectedTags.every((tag) => recipe.tags?.includes(tag)),
  )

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
          <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} gap={4} mb={4}>
            <Field.Root>
              <Field.Label>Kategorie</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  value={categoryFilter}
                >
                  <option value="">Alle Kategorien</option>
                  {recipeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Field.Root>
              <Field.Label>Schwierigkeit</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  onChange={(event) => setDifficultyFilter(event.target.value)}
                  value={difficultyFilter}
                >
                  <option value="">Alle Schwierigkeitsgrade</option>
                  {Object.entries(difficultyLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Field.Root>
              <Field.Label>Mindestbewertung</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  onChange={(event) =>
                    setMinimumRatingFilter(event.target.value)
                  }
                  value={minimumRatingFilter}
                >
                  <option value="">Alle Bewertungen</option>
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} Sterne oder höher
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Box as="fieldset" minW={0}>
              <Text as="legend" fontWeight="medium" mb={2}>
                Tags
              </Text>
              {availableTags.length > 0 ? (
                <Stack direction="row" flexWrap="wrap" gap={3}>
                  {availableTags.map((tag) => (
                    <Checkbox.Root
                      checked={selectedTags.includes(tag)}
                      key={tag}
                      onCheckedChange={({ checked }) =>
                        setSelectedTags((currentTags) =>
                          checked === true
                            ? [...currentTags, tag]
                            : currentTags.filter(
                                (selectedTag) => selectedTag !== tag,
                              ),
                        )
                      }
                      value={tag}
                    >
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                      <Checkbox.Label>{tag}</Checkbox.Label>
                    </Checkbox.Root>
                  ))}
                </Stack>
              ) : (
                <Text color="fg.muted">Keine Tags vorhanden.</Text>
              )}
            </Box>
          </SimpleGrid>
          {isLoading && !syncError && <Text>Rezepte werden geladen …</Text>}
          {(isError || syncError) && (
            <Text color="fg.error" role="alert">
              {syncError ?? 'Rezepte konnten nicht geladen werden.'}
            </Text>
          )}
          {!isLoading && !isError && !syncError && recipes.length === 0 && (
            <Text>Noch keine Rezepte vorhanden.</Text>
          )}
          {!isLoading &&
            !isError &&
            !syncError &&
            recipes.length > 0 &&
            visibleRecipes.length === 0 && (
              <Text>Keine Rezepte entsprechen den Filtern.</Text>
            )}
          <Stack aria-label="Rezeptansicht" direction="row" mb={4} role="group">
            <Button
              aria-pressed={view === 'tiles'}
              onClick={() => setView('tiles')}
              variant={view === 'tiles' ? 'solid' : 'outline'}
            >
              Kacheln
            </Button>
            <Button
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              variant={view === 'list' ? 'solid' : 'outline'}
            >
              Liste
            </Button>
          </Stack>
          <SimpleGrid
            as="ul"
            columns={{
              base: 1,
              md: view === 'tiles' ? 2 : 1,
              xl: view === 'tiles' ? 3 : 1,
            }}
            gap={3}
            listStyleType="none"
          >
            {!isError &&
              !syncError &&
              visibleRecipes.map((recipe) => (
                <Box
                  as="li"
                  borderWidth="1px"
                  key={recipe.id}
                  p={4}
                  rounded="md"
                >
                  <Stack
                    alignItems={
                      view === 'tiles'
                        ? 'stretch'
                        : { base: 'start', md: 'center' }
                    }
                    direction={
                      view === 'tiles'
                        ? 'column'
                        : { base: 'column', md: 'row' }
                    }
                    justifyContent="space-between"
                  >
                    {recipe.hasImage ? (
                      <Image
                        alt={recipe.name}
                        h={view === 'tiles' ? '40' : { base: '40', md: '20' }}
                        loading="lazy"
                        objectFit="cover"
                        rounded="md"
                        src={`/api/recipe-image?id=${encodeURIComponent(recipe.id)}&revision=${recipe.revision}`}
                        w={
                          view === 'tiles' ? 'full' : { base: 'full', md: '28' }
                        }
                      />
                    ) : (
                      <Box
                        alignItems="center"
                        aria-label={`${recipe.name}: kein Bild`}
                        bg="bg.subtle"
                        display="flex"
                        h={view === 'tiles' ? '40' : { base: '40', md: '20' }}
                        justifyContent="center"
                        rounded="md"
                        role="img"
                        w={
                          view === 'tiles' ? 'full' : { base: 'full', md: '28' }
                        }
                      >
                        <Text color="fg.muted">Kein Bild</Text>
                      </Box>
                    )}
                    <Box flex="1" minW={0}>
                      <Text fontWeight="semibold" overflowWrap="anywhere">
                        {recipe.name}
                      </Text>
                      <Stack gap={1} mt={2}>
                        <Text color="fg.muted">
                          Kategorie:{' '}
                          {recipeCategories.find(
                            ({ id }) => id === recipe.category,
                          )?.name ?? 'Keine Kategorie'}
                        </Text>
                        <Text color="fg.muted">
                          Bewertung:{' '}
                          {recipe.rating == null
                            ? 'Keine Bewertung'
                            : `${recipe.rating} / 5`}
                        </Text>
                        <Text color="fg.muted">
                          Schwierigkeit:{' '}
                          {recipe.difficulty
                            ? difficultyLabels[recipe.difficulty]
                            : 'Keine Angabe'}
                        </Text>
                      </Stack>
                    </Box>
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
          </SimpleGrid>
        </Box>
      </Stack>
    </Container>
  )
}
