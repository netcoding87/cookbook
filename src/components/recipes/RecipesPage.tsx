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
  Checkbox,
  Container,
  Dialog,
  Heading,
  IconButton,
  Image,
  Menu,
  Portal,
  RadioGroup,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink } from '@tanstack/react-router'
import {
  LuChevronDown,
  LuFilter,
  LuGrid2X2,
  LuImage,
  LuList,
  LuStar,
} from 'react-icons/lu'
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

const difficultyColorPalettes = {
  easy: 'green',
  medium: 'yellow',
  hard: 'red',
} as const

const sortOptions = [
  { value: 'title-asc', label: 'Titel (A-Z)' },
  { value: 'title-desc', label: 'Titel (Z-A)' },
  { value: 'rating-desc', label: 'Bewertung (höchste zuerst)' },
  { value: 'rating-asc', label: 'Bewertung (niedrigste zuerst)' },
] as const

type SortOrder = (typeof sortOptions)[number]['value']

function compareRecipes(
  first: { id: string; name: string; rating?: number | null },
  second: { id: string; name: string; rating?: number | null },
  sortOrder: SortOrder,
) {
  if (sortOrder === 'rating-asc' || sortOrder === 'rating-desc') {
    if (first.rating == null && second.rating != null) return 1
    if (first.rating != null && second.rating == null) return -1
    const ratingDifference =
      ((first.rating ?? 0) - (second.rating ?? 0)) *
      (sortOrder === 'rating-asc' ? 1 : -1)
    if (ratingDifference !== 0) return ratingDifference
  }

  const titleDifference = first.name.localeCompare(second.name, undefined, {
    sensitivity: 'base',
  })
  return (
    titleDifference * (sortOrder === 'title-desc' ? -1 : 1) ||
    first.id.localeCompare(second.id)
  )
}

function DeleteRecipeAction({
  flex,
  onDelete,
  recipeName,
}: {
  flex?: string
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
          flex={flex}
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
  const [sortOrder, setSortOrder] = useState<SortOrder>('title-asc')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState<Array<string>>([])
  const [difficultyFilter, setDifficultyFilter] = useState<Array<string>>([])
  const [minimumRatingFilter, setMinimumRatingFilter] = useState('')
  const [selectedTags, setSelectedTags] = useState<Array<string>>([])
  const activeFilterCount =
    categoryFilter.length +
    difficultyFilter.length +
    Number(minimumRatingFilter !== '') +
    selectedTags.length
  const availableTags = [
    ...new Set(recipes.flatMap((recipe) => recipe.tags ?? [])),
  ].sort((first, second) => first.localeCompare(second))
  const matchingCategoryIds = new Set(
    categoryFilter.flatMap((id) => [...getCategoryAndDescendantIds(id)]),
  )
  const visibleRecipes = recipes.filter(
    (recipe) =>
      (categoryFilter.length === 0 ||
        matchingCategoryIds.has(recipe.category ?? '')) &&
      (difficultyFilter.length === 0 ||
        difficultyFilter.includes(recipe.difficulty ?? '')) &&
      (!minimumRatingFilter ||
        (recipe.rating != null &&
          recipe.rating >= Number(minimumRatingFilter))) &&
      selectedTags.every((tag) => recipe.tags?.includes(tag)),
  )
  const sortedRecipes = [...visibleRecipes].sort((first, second) =>
    compareRecipes(first, second, sortOrder),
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
          <Stack borderBottomWidth="1px" gap={0} mb={4}>
            <Stack
              alignItems={{ base: 'stretch', md: 'center' }}
              direction={{ base: 'column', md: 'row' }}
              justifyContent="space-between"
              py={3}
            >
              <Stack direction="row" flexWrap="wrap">
                <Button
                  aria-controls="recipe-filters"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((open) => !open)}
                  variant="plain"
                >
                  <LuFilter aria-hidden="true" />
                  Filter{activeFilterCount > 0 && ` (${activeFilterCount})`}
                </Button>
                {activeFilterCount > 0 && (
                  <Button
                    onClick={() => {
                      setCategoryFilter([])
                      setDifficultyFilter([])
                      setMinimumRatingFilter('')
                      setSelectedTags([])
                    }}
                    variant="plain"
                  >
                    Filter zurücksetzen
                  </Button>
                )}
              </Stack>
              <Stack alignItems="center" direction="row" flexWrap="wrap">
                <Menu.Root positioning={{ placement: 'bottom-end' }}>
                  <Menu.Trigger asChild>
                    <Button variant="plain">
                      Sortieren
                      <LuChevronDown aria-hidden="true" />
                    </Button>
                  </Menu.Trigger>
                  <Portal>
                    <Menu.Positioner>
                      <Menu.Content>
                        <Menu.RadioItemGroup
                          onValueChange={({ value }) => {
                            const selected = sortOptions.find(
                              (option) => option.value === value,
                            )
                            if (selected) setSortOrder(selected.value)
                          }}
                          value={sortOrder}
                        >
                          {sortOptions.map(({ value, label }) => (
                            <Menu.RadioItem key={value} value={value}>
                              {label}
                              <Menu.ItemIndicator />
                            </Menu.RadioItem>
                          ))}
                        </Menu.RadioItemGroup>
                      </Menu.Content>
                    </Menu.Positioner>
                  </Portal>
                </Menu.Root>
                <Stack aria-label="Rezeptansicht" direction="row" role="group">
                  <IconButton
                    aria-label="Kachelansicht"
                    aria-pressed={view === 'tiles'}
                    onClick={() => setView('tiles')}
                    variant={view === 'tiles' ? 'solid' : 'outline'}
                  >
                    <LuGrid2X2 aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    aria-label="Listenansicht"
                    aria-pressed={view === 'list'}
                    onClick={() => setView('list')}
                    variant={view === 'list' ? 'solid' : 'outline'}
                  >
                    <LuList aria-hidden="true" />
                  </IconButton>
                </Stack>
              </Stack>
            </Stack>
            <Box
              aria-label="Rezeptfilter"
              as="section"
              borderTopWidth="1px"
              hidden={!filtersOpen}
              id="recipe-filters"
              p={4}
              pt={6}
            >
              <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} gap={4}>
                <Box as="fieldset" minW={0}>
                  <Text as="legend" fontWeight="medium" mb={2}>
                    Kategorie
                  </Text>
                  <Stack gap={3} pt={2}>
                    {recipeCategories.map((category) => (
                      <Checkbox.Root
                        checked={categoryFilter.includes(category.id)}
                        key={category.id}
                        onCheckedChange={({ checked }) =>
                          setCategoryFilter((current) =>
                            checked === true
                              ? [...current, category.id]
                              : current.filter((id) => id !== category.id),
                          )
                        }
                        size="sm"
                        value={category.id}
                        variant="outline"
                      >
                        <Checkbox.HiddenInput />
                        <Checkbox.Control />
                        <Checkbox.Label
                          color="fg.muted"
                          fontWeight="normal"
                          lineHeight="1.5"
                        >
                          {category.name}
                        </Checkbox.Label>
                      </Checkbox.Root>
                    ))}
                  </Stack>
                </Box>
                <Box as="fieldset" minW={0}>
                  <Text as="legend" fontWeight="medium" mb={2}>
                    Schwierigkeit
                  </Text>
                  <Stack gap={3} pt={2}>
                    {Object.entries(difficultyLabels).map(([value, label]) => (
                      <Checkbox.Root
                        checked={difficultyFilter.includes(value)}
                        key={value}
                        onCheckedChange={({ checked }) =>
                          setDifficultyFilter((current) =>
                            checked === true
                              ? [...current, value]
                              : current.filter((item) => item !== value),
                          )
                        }
                        size="sm"
                        value={value}
                        variant="outline"
                      >
                        <Checkbox.HiddenInput />
                        <Checkbox.Control />
                        <Checkbox.Label
                          color="fg.muted"
                          fontWeight="normal"
                          lineHeight="1.5"
                        >
                          {label}
                        </Checkbox.Label>
                      </Checkbox.Root>
                    ))}
                  </Stack>
                </Box>
                <RadioGroup.Root
                  onValueChange={({ value }) => {
                    if (value !== null) setMinimumRatingFilter(value)
                  }}
                  size="sm"
                  value={minimumRatingFilter || null}
                  variant="outline"
                >
                  <RadioGroup.Label
                    display="block"
                    fontWeight="medium"
                    mb={2}
                    textStyle="md"
                  >
                    Bewertung
                  </RadioGroup.Label>
                  <Stack gap={3} pt={2}>
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <RadioGroup.Item key={rating} value={String(rating)}>
                        <RadioGroup.ItemHiddenInput />
                        <RadioGroup.ItemControl />
                        <RadioGroup.ItemText
                          color="fg.muted"
                          fontWeight="normal"
                          lineHeight="1.5"
                        >
                          {rating} {rating === 1 ? 'Stern' : 'Sterne'} oder
                          höher
                        </RadioGroup.ItemText>
                      </RadioGroup.Item>
                    ))}
                  </Stack>
                </RadioGroup.Root>
                <Box as="fieldset" minW={0}>
                  <Text as="legend" fontWeight="medium" mb={2}>
                    Tags
                  </Text>
                  {availableTags.length > 0 ? (
                    <Stack gap={3}>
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
                          size="sm"
                          value={tag}
                          variant="outline"
                        >
                          <Checkbox.HiddenInput />
                          <Checkbox.Control />
                          <Checkbox.Label
                            color="fg.muted"
                            fontWeight="normal"
                            lineHeight="1.5"
                          >
                            {tag}
                          </Checkbox.Label>
                        </Checkbox.Root>
                      ))}
                    </Stack>
                  ) : (
                    <Text color="fg.muted" fontSize="sm">
                      Keine Tags vorhanden.
                    </Text>
                  )}
                </Box>
              </SimpleGrid>
            </Box>
          </Stack>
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
              sortedRecipes.map((recipe) => {
                const rating = recipe.rating
                const recipeImage = recipe.hasImage ? (
                  <Image
                    alt={recipe.name}
                    h={view === 'tiles' ? '40' : { base: '40', md: '20' }}
                    loading="lazy"
                    objectFit="cover"
                    rounded="md"
                    src={`/api/recipe-image?id=${encodeURIComponent(recipe.id)}&revision=${recipe.revision}`}
                    w={view === 'tiles' ? 'full' : { base: 'full', md: '28' }}
                  />
                ) : (
                  <Box
                    alignItems="center"
                    aria-label={`${recipe.name}: kein Bild`}
                    bg="bg.subtle"
                    color="fg.muted"
                    display="flex"
                    h={view === 'tiles' ? '40' : { base: '40', md: '20' }}
                    justifyContent="center"
                    rounded="md"
                    role="img"
                    w={view === 'tiles' ? 'full' : { base: 'full', md: '28' }}
                  >
                    <LuImage aria-hidden="true" size={40} />
                  </Box>
                )

                const recipeActions = (
                  <Stack
                    direction="row"
                    mt={4}
                    w={view === 'tiles' ? 'full' : undefined}
                  >
                    <Button
                      asChild
                      flex={view === 'tiles' ? '1' : undefined}
                      size="sm"
                      variant="outline"
                    >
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
                      flex={view === 'tiles' ? '1' : undefined}
                      onDelete={() => deleteRecipe(recipe.id)}
                      recipeName={recipe.name}
                    />
                  </Stack>
                )

                return (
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
                      {view === 'tiles' ? (
                        <Box position="relative">
                          {recipeImage}
                          {rating != null && (
                            <Stack
                              align="center"
                              aria-label={`Bewertung: ${rating} von 5 Sternen`}
                              bg="blackAlpha.700"
                              bottom={2}
                              color="yellow.300"
                              direction="row"
                              gap={0}
                              position="absolute"
                              px={2}
                              py={1}
                              right={2}
                              role="img"
                              rounded="md"
                            >
                              {Array.from({ length: 5 }, (_, index) => (
                                <LuStar
                                  aria-hidden="true"
                                  fill={
                                    index < rating ? 'currentColor' : 'none'
                                  }
                                  key={index}
                                  size={16}
                                />
                              ))}
                            </Stack>
                          )}
                        </Box>
                      ) : (
                        recipeImage
                      )}
                      <Box flex="1" minW={0}>
                        {view === 'tiles' ? (
                          <>
                            <Stack align="center" direction="row" gap={2}>
                              <Text
                                flex="1"
                                fontWeight="semibold"
                                minW={0}
                                overflow="hidden"
                                textOverflow="ellipsis"
                                whiteSpace="nowrap"
                              >
                                {recipe.name}
                              </Text>
                              {recipe.difficulty && (
                                <Badge
                                  colorPalette={
                                    difficultyColorPalettes[recipe.difficulty]
                                  }
                                  flexShrink={0}
                                  variant="subtle"
                                >
                                  {difficultyLabels[recipe.difficulty]}
                                </Badge>
                              )}
                            </Stack>
                            <Text color="fg.muted" fontSize="sm" mt={1}>
                              {recipeCategories.find(
                                ({ id }) => id === recipe.category,
                              )?.name ?? 'Keine Kategorie'}
                            </Text>
                          </>
                        ) : (
                          <>
                            <Stack
                              align="center"
                              direction="row"
                              flexWrap="wrap"
                              justifyContent="space-between"
                            >
                              <Text
                                flex="1"
                                fontWeight="semibold"
                                minW={0}
                                overflow="hidden"
                                textOverflow="ellipsis"
                                whiteSpace="nowrap"
                              >
                                {recipe.name}
                              </Text>
                              {rating != null && (
                                <Stack
                                  align="center"
                                  aria-label={`Bewertung: ${rating} von 5 Sternen`}
                                  color="yellow.300"
                                  direction="row"
                                  flexShrink={0}
                                  gap={0}
                                  ml="auto"
                                  role="img"
                                >
                                  {Array.from({ length: 5 }, (_, index) => (
                                    <LuStar
                                      aria-hidden="true"
                                      fill={
                                        index < rating ? 'currentColor' : 'none'
                                      }
                                      key={index}
                                      size={16}
                                    />
                                  ))}
                                </Stack>
                              )}
                            </Stack>
                            <Stack
                              align="center"
                              direction="row"
                              flexWrap="wrap"
                              gap={2}
                              mt={1}
                            >
                              <Text color="fg.muted" fontSize="sm">
                                {recipeCategories.find(
                                  ({ id }) => id === recipe.category,
                                )?.name ?? 'Keine Kategorie'}
                              </Text>
                              {recipe.difficulty && (
                                <Badge
                                  colorPalette={
                                    difficultyColorPalettes[recipe.difficulty]
                                  }
                                  flexShrink={0}
                                  ml="auto"
                                  variant="subtle"
                                >
                                  {difficultyLabels[recipe.difficulty]}
                                </Badge>
                              )}
                            </Stack>
                            {recipeActions}
                          </>
                        )}
                      </Box>
                      {view === 'tiles' && recipeActions}
                    </Stack>
                  </Box>
                )
              })}
          </SimpleGrid>
        </Box>
      </Stack>
    </Container>
  )
}
