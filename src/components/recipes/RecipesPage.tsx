import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  CloseButton,
  Container,
  Drawer,
  Grid,
  Image,
  Input,
  InputGroup,
  Menu,
  Portal,
  RadioGroup,
  Separator,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink } from '@tanstack/react-router'
import {
  LuChevronDown,
  LuFilter,
  LuImage,
  LuImageOff,
  LuPlus,
  LuSearch,
  LuStar,
} from 'react-icons/lu'
import { RecipeEmptyState } from './RecipeEmptyState'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { useRecipeOverviewSearchMemory } from './RecipeOverviewSearchContext'
import { RecipeTileSkeletonGrid } from './RecipeTileSkeleton'
import type { RecipeScope } from '@/db/collections'
import type {
  RecipeFilters,
  RecipeOverviewSearch,
  RecipeSortOrder,
} from '@/lib/recipe-overview-search'
import { ErrorState } from '@/components/ErrorState'
import { initialRecipeSyncStatus } from '@/db/collections'
import {
  difficultyColorPalettes,
  difficultyLabels,
  recipeCategories,
} from '@/lib/recipe-options'
import {
  createRecipeOverviewSearch,
  getRecipeFilters,
  getRecipeSortOrder,
} from '@/lib/recipe-overview-search'
import {
  createRecipeSearchMatcher,
  recipeSearchMaxLength,
} from '@/lib/recipe-search'
import { FormActions } from '@/components/FormActions'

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

const sortOptions = [
  { value: 'title-asc', label: 'Titel (A-Z)' },
  { value: 'title-desc', label: 'Titel (Z-A)' },
  { value: 'category-asc', label: 'Kategorie (A-Z)' },
  { value: 'category-desc', label: 'Kategorie (Z-A)' },
  { value: 'rating-desc', label: 'Bewertung (höchste zuerst)' },
  { value: 'rating-asc', label: 'Bewertung (niedrigste zuerst)' },
  { value: 'difficulty-asc', label: 'Schwierigkeit (leicht zuerst)' },
  { value: 'difficulty-desc', label: 'Schwierigkeit (schwer zuerst)' },
] as const satisfies ReadonlyArray<{ value: RecipeSortOrder; label: string }>

const emptyFilters: RecipeFilters = {
  categories: [],
  difficulties: [],
  minimumRating: '',
  tags: [],
}

function copyFilters(filters: RecipeFilters): RecipeFilters {
  return {
    categories: [...filters.categories],
    difficulties: [...filters.difficulties],
    minimumRating: filters.minimumRating,
    tags: [...filters.tags],
  }
}

function countActiveFilters(filters: RecipeFilters) {
  return (
    filters.categories.length +
    filters.difficulties.length +
    Number(filters.minimumRating !== '') +
    filters.tags.length
  )
}

function getVisibleFilterOptions(
  options: Array<{ value: string; label: string }>,
  selectedValues: Array<string>,
  expanded: boolean,
) {
  if (expanded || options.length <= 5) return options
  return options.filter(
    (option, index) => index < 5 || selectedValues.includes(option.value),
  )
}

function compareRecipes(
  first: {
    id: string
    name: string
    category?: string | null
    rating?: number | null
    difficulty?: 'easy' | 'medium' | 'hard' | null
  },
  second: {
    id: string
    name: string
    category?: string | null
    rating?: number | null
    difficulty?: 'easy' | 'medium' | 'hard' | null
  },
  sortOrder: RecipeSortOrder,
) {
  if (sortOrder === 'rating-asc' || sortOrder === 'rating-desc') {
    if (first.rating == null && second.rating != null) return 1
    if (first.rating != null && second.rating == null) return -1
    const ratingDifference =
      ((first.rating ?? 0) - (second.rating ?? 0)) *
      (sortOrder === 'rating-asc' ? 1 : -1)
    if (ratingDifference !== 0) return ratingDifference
  }

  if (sortOrder === 'category-asc' || sortOrder === 'category-desc') {
    if (first.category == null && second.category != null) return 1
    if (first.category != null && second.category == null) return -1
    if (first.category != null && second.category != null) {
      const firstCategory =
        recipeCategories.find((category) => category.id === first.category)
          ?.name ?? ''
      const secondCategory =
        recipeCategories.find((category) => category.id === second.category)
          ?.name ?? ''
      const categoryDifference = firstCategory.localeCompare(
        secondCategory,
        undefined,
        { sensitivity: 'base' },
      )
      if (categoryDifference !== 0) {
        return categoryDifference * (sortOrder === 'category-desc' ? -1 : 1)
      }
    }
  }

  if (sortOrder === 'difficulty-asc' || sortOrder === 'difficulty-desc') {
    if (first.difficulty == null && second.difficulty != null) return 1
    if (first.difficulty != null && second.difficulty == null) return -1
    if (first.difficulty != null && second.difficulty != null) {
      const difficultyOrder = { easy: 0, medium: 1, hard: 2 }
      const difficultyDifference =
        difficultyOrder[first.difficulty] - difficultyOrder[second.difficulty]
      if (difficultyDifference !== 0) {
        return difficultyDifference * (sortOrder === 'difficulty-desc' ? -1 : 1)
      }
    }
  }

  const titleDifference = first.name.localeCompare(second.name, undefined, {
    sensitivity: 'base',
  })
  return (
    titleDifference * (sortOrder === 'title-desc' ? -1 : 1) ||
    first.id.localeCompare(second.id)
  )
}

export function RecipesPage({
  onSearchChange,
  scope,
  search,
}: {
  onSearchChange: (
    search: RecipeOverviewSearch,
    options?: { replace?: boolean },
  ) => void
  scope: RecipeScope
  search: RecipeOverviewSearch
}) {
  const recipesCollection = scope.collection
  const { data: recipes, isLoading, isError } = useLiveQuery(recipesCollection)
  const syncStatus = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncStatus,
    () => initialRecipeSyncStatus,
  )
  const syncFailed = syncStatus.failed || isError
  const showStaleRecipes = syncFailed && syncStatus.synced
  const showSyncFailure = syncFailed && !syncStatus.synced
  const createDisabled = isLoading || syncFailed
  const feedback = useContext(RecipeFeedbackContext)
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const [failedImages, setFailedImages] = useState<Array<string>>([])
  const overviewSearchMemory = useRecipeOverviewSearchMemory()
  useEffect(() => {
    overviewSearchMemory.current = search
  }, [overviewSearchMemory, search])
  const sortOrder = getRecipeSortOrder(search)
  const appliedFilters = getRecipeFilters(search)
  const urlQuery = search.q ?? ''
  const [searchInput, setSearchInput] = useState(urlQuery)
  // Terms this page wrote to the URL that the router may not have caught up
  // with yet; any other URL term comes from outside (history navigation).
  const pendingQueries = useRef(new Set<string>())
  useEffect(() => {
    const pending = pendingQueries.current
    if (pending.has(urlQuery)) {
      if ([...pending].at(-1) === urlQuery) pending.clear()
      return
    }
    pending.clear()
    setSearchInput(urlQuery)
  }, [urlQuery])
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState<RecipeFilters>(emptyFilters)
  const [categoriesExpanded, setCategoriesExpanded] = useState(false)
  const [tagsExpanded, setTagsExpanded] = useState(false)
  const activeFilterCount = countActiveFilters(appliedFilters)
  const availableTags = [
    ...new Set(recipes.flatMap((recipe) => recipe.tags ?? [])),
  ].sort((first, second) => first.localeCompare(second))
  const tagOptions = [...new Set([...availableTags, ...draftFilters.tags])].map(
    (tag) => ({ value: tag, label: tag }),
  )
  const categoryOptions = recipeCategories.map(({ id, name }) => ({
    value: id,
    label: name,
  }))
  const visibleCategories = getVisibleFilterOptions(
    categoryOptions,
    draftFilters.categories,
    categoriesExpanded,
  )
  const visibleTags = getVisibleFilterOptions(
    tagOptions,
    draftFilters.tags,
    tagsExpanded,
  )
  const matchingCategoryIds = new Set(
    appliedFilters.categories.flatMap((id) => [
      ...getCategoryAndDescendantIds(id),
    ]),
  )
  const matchesSearch = createRecipeSearchMatcher(searchInput)
  const visibleRecipes = recipes.filter(
    (recipe) =>
      matchesSearch(recipe) &&
      (appliedFilters.categories.length === 0 ||
        matchingCategoryIds.has(recipe.category ?? '')) &&
      (appliedFilters.difficulties.length === 0 ||
        appliedFilters.difficulties.includes(recipe.difficulty ?? '')) &&
      (!appliedFilters.minimumRating ||
        (recipe.rating != null &&
          recipe.rating >= Number(appliedFilters.minimumRating))) &&
      appliedFilters.tags.every((tag) => recipe.tags?.includes(tag)),
  )
  const sortedRecipes = [...visibleRecipes].sort((first, second) =>
    compareRecipes(first, second, sortOrder),
  )

  function applyFilters(filters: RecipeFilters) {
    writeSearch(createRecipeOverviewSearch(filters, sortOrder, searchInput))
  }

  function writeSearch(
    next: RecipeOverviewSearch,
    options?: { replace?: boolean },
  ) {
    const pending = pendingQueries.current
    const query = next.q ?? ''
    if (query !== urlQuery) {
      pending.delete(query)
      pending.add(query)
    }
    onSearchChange(next, options)
  }

  function changeSearch(query: string) {
    setSearchInput(query)
    writeSearch(createRecipeOverviewSearch(appliedFilters, sortOrder, query), {
      replace: true,
    })
  }

  function resetSearchAndFilters() {
    setSearchInput('')
    setDraftFilters(emptyFilters)
    writeSearch(createRecipeOverviewSearch(emptyFilters, sortOrder))
  }

  function resetDraftFilters() {
    setDraftFilters(emptyFilters)
  }

  return (
    <Container maxW="full" px={0}>
      <Stack gap={8}>
        {feedback.message && <Text role="status">{feedback.message}</Text>}
        <Box as="section">
          <Stack borderBottomWidth="1px" gap={0} mb={4}>
            <Grid
              alignItems="center"
              columnGap={{ base: 4, md: 2 }}
              py={3}
              rowGap={3}
              templateAreas={{
                base: '"search search create" "sort filter filter"',
                md: '"search sort filter create"',
              }}
              templateColumns={{
                base: 'minmax(0, 1fr) auto auto',
                md: 'minmax(0, 1fr) auto auto auto',
              }}
            >
              <Box gridArea="search" maxW={{ md: 'sm' }}>
                <InputGroup
                  endElement={
                    searchInput ? (
                      <CloseButton
                        aria-label="Suche leeren"
                        me="-2"
                        onClick={() => changeSearch('')}
                        size="xs"
                      />
                    ) : undefined
                  }
                  startElement={<LuSearch aria-hidden="true" />}
                >
                  <Input
                    aria-label="Rezepte durchsuchen"
                    maxLength={recipeSearchMaxLength}
                    onChange={(event) => changeSearch(event.target.value)}
                    placeholder="Rezepte durchsuchen"
                    size={{ base: 'sm', md: 'md' }}
                    type="search"
                    value={searchInput}
                  />
                </InputGroup>
              </Box>
              <Stack alignItems="center" direction="row" gridArea="sort">
                <Menu.Root positioning={{ placement: 'bottom-end' }}>
                  <Menu.Trigger asChild>
                    <Button px={{ base: 2, md: 4 }} variant="plain">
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
                            if (selected && selected.value !== sortOrder)
                              writeSearch(
                                createRecipeOverviewSearch(
                                  appliedFilters,
                                  selected.value,
                                  searchInput,
                                ),
                              )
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
              </Stack>
              <Stack
                alignItems="center"
                direction="row"
                gridArea="filter"
                justifyContent="flex-end"
              >
                <Drawer.Root
                  closeOnEscape
                  closeOnInteractOutside
                  onOpenChange={({ open }) => {
                    if (open) setDraftFilters(copyFilters(appliedFilters))
                    setFiltersOpen(open)
                  }}
                  open={filtersOpen}
                  placement="end"
                  size={{ base: 'full', md: 'sm' }}
                >
                  <Drawer.Trigger asChild>
                    <Button
                      aria-expanded={filtersOpen}
                      px={{ base: 2, md: 4 }}
                      variant="plain"
                    >
                      <LuFilter aria-hidden="true" />
                      Filter{activeFilterCount > 0 && ` (${activeFilterCount})`}
                    </Button>
                  </Drawer.Trigger>
                  <Portal>
                    <Drawer.Backdrop
                      onClick={() => setFiltersOpen(false)}
                      pointerEvents="auto"
                    />
                    <Drawer.Positioner>
                      <Drawer.Content
                        display="flex"
                        flexDirection="column"
                        h="100dvh"
                        maxH="100dvh"
                      >
                        <Drawer.Header>
                          <Drawer.Title>Filter</Drawer.Title>
                          <Drawer.CloseTrigger asChild>
                            <CloseButton aria-label="Schließen" size="sm" />
                          </Drawer.CloseTrigger>
                        </Drawer.Header>
                        <Drawer.Body flex="1" minH={0} overflowY="auto">
                          {countActiveFilters(draftFilters) > 0 && (
                            <Button
                              justifyContent="center"
                              mb={4}
                              onClick={resetDraftFilters}
                              variant="outline"
                              w="full"
                            >
                              Filter zurücksetzen
                            </Button>
                          )}
                          <Stack gap={4} separator={<Separator />}>
                            <Box as="fieldset" minW={0}>
                              <Text as="legend" fontWeight="medium" mb={2}>
                                Kategorie
                              </Text>
                              <Stack gap={3} pt={2}>
                                {visibleCategories.map(({ value, label }) => (
                                  <Checkbox.Root
                                    checked={draftFilters.categories.includes(
                                      value,
                                    )}
                                    key={value}
                                    onCheckedChange={({ checked }) =>
                                      setDraftFilters((current) => ({
                                        ...current,
                                        categories:
                                          checked === true
                                            ? [...current.categories, value]
                                            : current.categories.filter(
                                                (id) => id !== value,
                                              ),
                                      }))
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
                                {categoryOptions.length > 5 && (
                                  <Button
                                    alignSelf="flex-start"
                                    onClick={() =>
                                      setCategoriesExpanded(
                                        (expanded) => !expanded,
                                      )
                                    }
                                    size="sm"
                                    variant="plain"
                                  >
                                    {categoriesExpanded
                                      ? 'Weniger anzeigen'
                                      : 'Weitere anzeigen'}
                                  </Button>
                                )}
                              </Stack>
                            </Box>
                            <Box as="fieldset" minW={0}>
                              <Text as="legend" fontWeight="medium" mb={2}>
                                Schwierigkeit
                              </Text>
                              <Stack gap={3} pt={2}>
                                {Object.entries(difficultyLabels).map(
                                  ([value, label]) => (
                                    <Checkbox.Root
                                      checked={draftFilters.difficulties.includes(
                                        value,
                                      )}
                                      key={value}
                                      onCheckedChange={({ checked }) =>
                                        setDraftFilters((current) => ({
                                          ...current,
                                          difficulties:
                                            checked === true
                                              ? [...current.difficulties, value]
                                              : current.difficulties.filter(
                                                  (item) => item !== value,
                                                ),
                                        }))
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
                                  ),
                                )}
                              </Stack>
                            </Box>
                            <RadioGroup.Root
                              onValueChange={({ value }) =>
                                setDraftFilters((current) => ({
                                  ...current,
                                  minimumRating: value ?? '',
                                }))
                              }
                              size="sm"
                              value={draftFilters.minimumRating || null}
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
                                  <RadioGroup.Item
                                    key={rating}
                                    value={String(rating)}
                                  >
                                    <RadioGroup.ItemHiddenInput />
                                    <RadioGroup.ItemControl />
                                    <RadioGroup.ItemText
                                      color="fg.muted"
                                      fontWeight="normal"
                                      lineHeight="1.5"
                                    >
                                      {rating}{' '}
                                      {rating === 1 ? 'Stern' : 'Sterne'} oder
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
                              {visibleTags.length > 0 ? (
                                <Stack gap={3}>
                                  {visibleTags.map(({ value, label }) => (
                                    <Checkbox.Root
                                      checked={draftFilters.tags.includes(
                                        value,
                                      )}
                                      key={value}
                                      onCheckedChange={({ checked }) =>
                                        setDraftFilters((current) => ({
                                          ...current,
                                          tags:
                                            checked === true
                                              ? [...current.tags, value]
                                              : current.tags.filter(
                                                  (tag) => tag !== value,
                                                ),
                                        }))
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
                                  {tagOptions.length > 5 && (
                                    <Button
                                      alignSelf="flex-start"
                                      onClick={() =>
                                        setTagsExpanded((expanded) => !expanded)
                                      }
                                      size="sm"
                                      variant="plain"
                                    >
                                      {tagsExpanded
                                        ? 'Weniger anzeigen'
                                        : 'Weitere anzeigen'}
                                    </Button>
                                  )}
                                </Stack>
                              ) : (
                                <Text color="fg.muted" fontSize="sm">
                                  Keine Tags vorhanden.
                                </Text>
                              )}
                            </Box>
                          </Stack>
                        </Drawer.Body>
                        <Drawer.Footer borderTopWidth="1px" flexShrink={0}>
                          <FormActions>
                            <Button
                              onClick={() => setFiltersOpen(false)}
                              variant="outline"
                            >
                              Abbrechen
                            </Button>
                            <Button
                              onClick={() => {
                                applyFilters(copyFilters(draftFilters))
                                setFiltersOpen(false)
                              }}
                            >
                              Filter anwenden
                            </Button>
                          </FormActions>
                        </Drawer.Footer>
                      </Drawer.Content>
                    </Drawer.Positioner>
                  </Portal>
                </Drawer.Root>
              </Stack>
              <Button
                asChild
                gridArea="create"
                justifySelf="end"
                px={{ base: 0, md: 4 }}
                size={{ base: 'sm', md: 'md' }}
              >
                <RouterLink
                  aria-disabled={createDisabled}
                  aria-label="Rezept anlegen"
                  data-disabled={createDisabled ? '' : undefined}
                  onClick={(event) => {
                    if (createDisabled) {
                      event.preventDefault()
                      return
                    }
                    feedback.setMessage('')
                  }}
                  tabIndex={createDisabled ? -1 : undefined}
                  to="/new"
                >
                  <Box as="span" hideFrom="md">
                    <LuPlus aria-hidden="true" />
                  </Box>
                  <Box as="span" hideBelow="md">
                    Rezept anlegen
                  </Box>
                </RouterLink>
              </Button>
            </Grid>
          </Stack>
          {isLoading && !syncFailed && <RecipeTileSkeletonGrid />}
          {showStaleRecipes && (
            <Alert.Root role="alert" status="warning">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  Rezepte werden gerade nicht synchronisiert.
                </Alert.Title>
                <Alert.Description>
                  Die angezeigten Rezepte können veraltet sein. Die
                  Synchronisierung wird automatisch fortgesetzt; solange sind
                  keine Änderungen möglich.
                </Alert.Description>
              </Alert.Content>
            </Alert.Root>
          )}
          {showSyncFailure && (
            <ErrorState
              category="connection"
              description="Die Rezepte konnten nicht synchronisiert werden. Die Verbindung wird automatisch erneut versucht."
              title="Rezepte können nicht geladen werden."
            />
          )}
          {!isLoading && !syncFailed && recipes.length === 0 && (
            <RecipeEmptyState
              action={
                <Button asChild>
                  <RouterLink onClick={() => feedback.setMessage('')} to="/new">
                    <LuPlus aria-hidden="true" />
                    Erstes Rezept anlegen
                  </RouterLink>
                </Button>
              }
              description="Lege dein erstes Rezept an, um deine Sammlung zu starten."
              illustration="/illustrations/empty-recipes.svg"
              title="Noch keine Rezepte vorhanden."
            />
          )}
          {!isLoading &&
            !showSyncFailure &&
            recipes.length > 0 &&
            visibleRecipes.length === 0 && (
              <RecipeEmptyState
                action={
                  <Button onClick={resetSearchAndFilters}>
                    Suche und Filter zurücksetzen
                  </Button>
                }
                description="Passe deine Suche oder Filter an oder setze sie zurück, um wieder Rezepte zu sehen."
                illustration="/illustrations/no-results.svg"
                title="Keine passenden Rezepte gefunden."
              />
            )}
          <SimpleGrid
            as="ul"
            columns={{ base: 1, md: 2, xl: 3 }}
            gap={3}
            listStyleType="none"
          >
            {!showSyncFailure &&
              sortedRecipes.map((recipe) => {
                const rating = recipe.rating
                const imageSrc = `/api/recipe-image?id=${encodeURIComponent(recipe.id)}&revision=${recipe.revision}`
                const recipeImage =
                  recipe.hasImage && failedImages.includes(imageSrc) ? (
                    <Box
                      alignItems="center"
                      aria-label={`${recipe.name}: Bild konnte nicht geladen werden`}
                      bg="bg.subtle"
                      color="fg.muted"
                      display="flex"
                      flexDirection="column"
                      gap={1}
                      h="40"
                      justifyContent="center"
                      role="img"
                      rounded="md"
                      w="full"
                    >
                      <LuImageOff aria-hidden="true" size={40} />
                      <Text fontSize="sm">Bild nicht verfügbar</Text>
                    </Box>
                  ) : recipe.hasImage ? (
                    <Image
                      alt={recipe.name}
                      h="40"
                      loading="lazy"
                      objectFit="cover"
                      onError={() =>
                        setFailedImages((current) =>
                          current.includes(imageSrc)
                            ? current
                            : [...current, imageSrc],
                        )
                      }
                      rounded="md"
                      src={imageSrc}
                      w="full"
                    />
                  ) : (
                    <Box
                      alignItems="center"
                      aria-label={`${recipe.name}: kein Bild`}
                      bg="bg.subtle"
                      color="fg.muted"
                      display="flex"
                      h="40"
                      justifyContent="center"
                      role="img"
                      rounded="md"
                      w="full"
                    >
                      <LuImage aria-hidden="true" size={40} />
                    </Box>
                  )

                return (
                  <Box as="li" key={recipe.id}>
                    <Box
                      asChild
                      borderWidth="1px"
                      display="block"
                      p={4}
                      rounded="md"
                    >
                      <RouterLink
                        aria-label={recipe.name}
                        onClick={() => feedback.setMessage('')}
                        params={{ id: recipe.id }}
                        to="/$id"
                      >
                        <Stack
                          alignItems="stretch"
                          direction="column"
                          justifyContent="space-between"
                        >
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
                          <Box flex="1" minW={0}>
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
                          </Box>
                        </Stack>
                      </RouterLink>
                    </Box>
                  </Box>
                )
              })}
          </SimpleGrid>
        </Box>
      </Stack>
    </Container>
  )
}
