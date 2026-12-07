import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Badge,
  Box,
  Button,
  Container,
  Dialog,
  Grid,
  Heading,
  Image,
  Portal,
  Separator,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink, useNavigate } from '@tanstack/react-router'
import { LuImage, LuStar } from 'react-icons/lu'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import {
  difficultyColorPalettes,
  difficultyLabels,
  recipeCategories,
  recipeUnits,
} from '@/lib/recipe-options'
import { sanitizeRecipePreparation } from '@/lib/recipe-preparation'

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

  const category = recipeCategories.find((item) => item.id === recipe.category)
  const rating = recipe.rating
  const preparation = recipe.preparations
    ? sanitizeRecipePreparation(recipe.preparations)
    : ''

  return (
    <Container maxW="full" px={0}>
      <Stack gap={6}>
        {message && <Text role="status">{message}</Text>}
        {deleteError && (
          <Text color="fg.error" role="alert">
            {deleteError}
          </Text>
        )}
        <Grid
          columnGap={6}
          rowGap={{ base: 6, md: 10 }}
          templateAreas={{
            base: '"title" "image" "details"',
            md: '"title image" "details image"',
          }}
          templateColumns={{
            base: 'minmax(0, 1fr)',
            md: 'minmax(0, 1fr) minmax(0, 1fr)',
          }}
          templateRows={{ md: 'auto 1fr' }}
        >
          <Stack gap={1} gridArea="title">
            <Heading as="h2" size="xl">
              {recipe.name}
            </Heading>
            {recipe.subtitle && <Text color="fg.muted">{recipe.subtitle}</Text>}
            {category && (
              <Text maxW="full" overflowWrap="anywhere">
                {category.name}
              </Text>
            )}
            {recipe.tags?.length ? (
              <Stack align="center" direction="row" flexWrap="wrap" gap={2}>
                {recipe.tags.map((tag, index) => (
                  <Badge
                    key={index}
                    maxW="full"
                    overflowWrap="anywhere"
                    variant="subtle"
                    whiteSpace="normal"
                  >
                    {tag}
                  </Badge>
                ))}
              </Stack>
            ) : null}
          </Stack>
          <Stack alignSelf="start" gap={4} gridArea="image" minW={0}>
            {(rating != null || recipe.difficulty) && (
              <Stack align="center" direction="row" gap={2}>
                {rating != null && (
                  <Stack
                    aria-label={`Bewertung: ${rating} von 5 Sternen`}
                    color="yellow.500"
                    direction="row"
                    gap={0}
                    role="img"
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <LuStar
                        aria-hidden="true"
                        fill={index < rating ? 'currentColor' : 'none'}
                        key={index}
                        size={20}
                      />
                    ))}
                  </Stack>
                )}
                {recipe.difficulty && (
                  <Badge
                    colorPalette={difficultyColorPalettes[recipe.difficulty]}
                    flexShrink={0}
                    ms="auto"
                    variant="subtle"
                  >
                    {difficultyLabels[recipe.difficulty]}
                  </Badge>
                )}
              </Stack>
            )}
            {recipe.hasImage ? (
              <Image
                alt={recipe.name}
                rounded="md"
                src={`/api/recipe-image?id=${encodeURIComponent(recipe.id)}&revision=${recipe.revision}`}
                w="full"
              />
            ) : (
              <Box
                alignItems="center"
                aria-label={`${recipe.name}: kein Bild`}
                aspectRatio="3 / 2"
                bg="bg.subtle"
                color="fg.muted"
                display="flex"
                justifyContent="center"
                role="img"
                rounded="md"
                w="full"
              >
                <LuImage aria-hidden="true" size={40} />
              </Box>
            )}
          </Stack>
          <Stack gap={6} gridArea="details">
            {(recipe.preparationTime ||
              recipe.cookingTime ||
              recipe.restTime) && (
              <Stack gap={1}>
                {recipe.preparationTime && (
                  <Text>Vorbereitungszeit: {recipe.preparationTime}</Text>
                )}
                {recipe.cookingTime && (
                  <Text>Back- / Kochzeit: {recipe.cookingTime}</Text>
                )}
                {recipe.restTime && <Text>Ruhezeit: {recipe.restTime}</Text>}
              </Stack>
            )}
            {recipe.ingredients?.length || recipe.servings ? (
              <Box>
                <Heading as="h3" mb={2} size="md">
                  Zutaten
                  {recipe.servings && (
                    <>
                      {' '}
                      <Text as="span" color="fg.muted" fontWeight="normal">
                        ({recipe.servings})
                      </Text>
                    </>
                  )}
                </Heading>
                {recipe.ingredients?.length ? (
                  <Stack as="ul" gap={1} listStyleType="none">
                    {recipe.ingredients.map((ingredient, index) => (
                      <Text as="li" key={index}>
                        {[
                          ingredient.amount,
                          recipeUnits.find(
                            (unit) => unit.id === ingredient.unit,
                          )?.name,
                          ingredient.name,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      </Text>
                    ))}
                  </Stack>
                ) : null}
              </Box>
            ) : null}
          </Stack>
        </Grid>
        {preparation && (
          <Box>
            <Heading as="h3" mb={2} size="md">
              Zubereitung
            </Heading>
            <Box
              css={{
                '& ol': {
                  listStyleType: 'decimal',
                  paddingInlineStart: '1.5em',
                },
                '& ul': {
                  listStyleType: 'disc',
                  paddingInlineStart: '1.5em',
                },
              }}
              dangerouslySetInnerHTML={{ __html: preparation }}
            />
          </Box>
        )}
        {recipe.source && <Text>Quelle: {recipe.source}</Text>}
        <Stack
          alignItems={{ base: 'stretch', md: 'center' }}
          direction={{ base: 'column', md: 'row' }}
          gap={2}
          justifyContent="space-between"
          order={{ base: 0, md: -1 }}
        >
          {backToRecipes}
          <Separator aria-hidden="true" hideFrom="md" my={2} />
          <Stack direction={{ base: 'column', md: 'row' }} gap={2}>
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
