import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Alert,
  Box,
  Button,
  Field,
  FileUpload,
  HStack,
  Heading,
  Image,
  Input,
  NativeSelect,
  RatingGroup,
  SegmentGroup,
  SimpleGrid,
  Stack,
  TagsInput,
  Text,
} from '@chakra-ui/react'
import { useBlocker } from '@tanstack/react-router'
import { LuImagePlus } from 'react-icons/lu'
import { FormActions } from '@/components/FormActions'
import {
  UnsavedChangesContext,
  discardChangesMessage,
} from '@/components/auth/UnsavedChangesContext'
import {
  RecipeConflictError,
  RecipeSyncPendingError,
  initialRecipeSyncStatus,
  syncBlockedMessage,
} from '@/db/collections'
import { recipeSchema } from '@/lib/recipe'
import { recipeCategories } from '@/lib/recipe-options'
import { IngredientTable } from './IngredientTable'
import { PreparationEditor } from './PreparationEditor'
import { RecipeDraftContext, isRecipeDraftDirty } from './RecipeDraftContext'
import type { RecipeImageChange, RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'

export function initialRecipe(recipe?: Recipe): Recipe {
  return {
    id: recipe?.id ?? crypto.randomUUID(),
    name: recipe?.name ?? '',
    subtitle: recipe?.subtitle ?? null,
    tags: recipe?.tags ?? [],
    category: recipe?.category ?? null,
    rating: recipe?.rating ?? null,
    difficulty: recipe?.difficulty ?? null,
    servings: recipe?.servings ?? null,
    preparationTime: recipe?.preparationTime ?? null,
    cookingTime: recipe?.cookingTime ?? null,
    restTime: recipe?.restTime ?? null,
    ingredients: recipe?.ingredients ?? [],
    preparations: recipe?.preparations ?? null,
    source: recipe?.source ?? null,
    revision: recipe?.revision,
    hasImage: recipe?.hasImage ?? false,
  }
}

type Props = {
  recipe?: Recipe
  scope: RecipeScope
  suggestions: Array<string>
  onCancel: () => void
  /**
   * The recipe was stored. `pending` means synchronization has not delivered
   * it yet, so it appears only once synchronization works again.
   */
  onSaved: (result: { pending: boolean }) => void
}

const difficultyOptions = [
  { value: 'easy', label: 'Einfach' },
  { value: 'medium', label: 'Mittel' },
  { value: 'hard', label: 'Schwer' },
] as const

export function RecipeForm({
  recipe,
  scope,
  suggestions,
  onCancel,
  onSaved,
}: Props) {
  const cache = useContext(RecipeDraftContext)
  if (!cache) throw new Error('Recipe draft context is unavailable')
  const saved = cache.current
  const [initial, setInitial] = useState(
    () => saved?.initial ?? initialRecipe(recipe),
  )
  const [draft, setDraft] = useState(() => saved?.draft ?? initial)
  const [image, setImage] = useState<RecipeImageChange>(
    () => saved?.image ?? { action: 'keep' },
  )
  const [preview, setPreview] = useState<string | null>(null)
  const [tag, setTag] = useState(() => saved?.tag ?? '')
  const [tagInputKey, setTagInputKey] = useState(0)
  const [error, setError] = useState(() =>
    saved?.pending
      ? 'Der Vorgang wurde unterbrochen. Bitte überprüfe den gespeicherten Stand.'
      : (saved?.error ?? ''),
  )
  const [conflict, setConflict] = useState(() => saved?.conflict ?? false)
  const [imported] = useState(() => saved?.imported)
  const [pending, setPending] = useState(false)
  const [reloading, setReloading] = useState(false)
  const [editorKey, setEditorKey] = useState(0)
  const mounted = useRef(false)
  const leaveApproved = useRef(false)
  const tagInputRef = useRef<HTMLInputElement>(null)
  const focusTagInputAfterReset = useRef(false)
  const setUnsaved = useContext(UnsavedChangesContext)
  const syncStatus = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncStatus,
    () => initialRecipeSyncStatus,
  )
  const dirty = isRecipeDraftDirty({ initial, draft, image, tag })

  useEffect(() => {
    if (leaveApproved.current) return
    cache.current = {
      recipe,
      initial,
      draft,
      image,
      tag,
      error,
      conflict,
      pending,
      imported,
    }
  }, [
    cache,
    recipe,
    initial,
    draft,
    image,
    tag,
    error,
    conflict,
    pending,
    imported,
  ])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!focusTagInputAfterReset.current) return
    focusTagInputAfterReset.current = false
    tagInputRef.current?.focus()
  }, [tagInputKey])
  useBlocker({
    enableBeforeUnload: false,
    shouldBlockFn: () => {
      if (
        dirty &&
        !leaveApproved.current &&
        !window.confirm(discardChangesMessage)
      )
        return true
      cache.current = null
      return false
    },
  })
  useEffect(() => {
    setUnsaved(dirty)
    return () => {
      setUnsaved(false)
    }
  }, [dirty, setUnsaved])
  useEffect(() => {
    if (image.action !== 'replace') {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(image.file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])
  const imageUrl =
    image.action === 'replace'
      ? preview
      : image.action === 'keep' && initial.hasImage
        ? `/api/recipe-image?id=${encodeURIComponent(initial.id)}&revision=${initial.revision}`
        : null
  const imageSelected = image.action === 'replace' || imageUrl !== null
  const availableTags = useMemo(
    () => suggestions.filter((item) => !draft.tags?.includes(item)),
    [suggestions, draft.tags],
  )

  function setField<TKey extends keyof Recipe>(key: TKey, value: Recipe[TKey]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (scope.getSyncStatus().failed) {
      setError(syncBlockedMessage)
      return
    }
    const withTag = tag.trim()
      ? {
          ...draft,
          tags: Array.from(new Set([...(draft.tags ?? []), tag.trim()])),
        }
      : draft
    const parsed = recipeSchema.safeParse(withTag)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const ingredient =
        issue.path[0] === 'ingredients' ? Number(issue.path[1]) + 1 : null
      setError(
        ingredient ? `Zutat ${ingredient}: ${issue.message}` : issue.message,
      )
      return
    }
    setError('')
    setConflict(false)
    setPending(true)
    let syncPending = false
    try {
      try {
        if (recipe) {
          if (!initial.revision) throw new Error('Die Rezeptversion fehlt.')
          await scope.updateRecipe(parsed.data, initial.revision, image)
        } else {
          await scope.createRecipe(parsed.data, image)
        }
      } catch (cause) {
        // The server stored the recipe; only its synchronization is late.
        if (!(cause instanceof RecipeSyncPendingError)) throw cause
        syncPending = true
      }
      if (!mounted.current) return
      leaveApproved.current = true
      setUnsaved(false)
      onSaved({ pending: syncPending })
    } catch (cause) {
      console.error('Rezept konnte nicht gespeichert werden:', cause)
      if (!mounted.current) return
      setConflict(cause instanceof RecipeConflictError)
      setError(
        cause instanceof Error
          ? cause.message
          : 'Das Rezept konnte nicht gespeichert werden.',
      )
    } finally {
      if (mounted.current) setPending(false)
    }
  }
  async function reload() {
    if (!window.confirm(discardChangesMessage)) return
    setPending(true)
    setReloading(true)
    try {
      const next = initialRecipe(await scope.loadRecipe(initial.id))
      if (!mounted.current) return
      setInitial(next)
      setDraft(next)
      setImage({ action: 'keep' })
      setTag('')
      setTagInputKey((key) => key + 1)
      setEditorKey((key) => key + 1)
      setConflict(false)
      setError('')
    } catch (cause) {
      console.error('Rezept konnte nicht erneut geladen werden:', cause)
      if (!mounted.current) return
      setError('Das Rezept konnte nicht erneut geladen werden.')
    } finally {
      if (mounted.current) {
        setPending(false)
        setReloading(false)
      }
    }
  }

  return (
    <Box as="form" onSubmit={(event) => void save(event)}>
      <fieldset disabled={pending}>
        <Stack gap={6}>
          <SimpleGrid alignItems="start" columns={{ base: 1, md: 2 }} gap={6}>
            <Stack gap={4}>
              <Field.Root required>
                <Field.Label>Rezeptname</Field.Label>
                <Input
                  onChange={(event) => setField('name', event.target.value)}
                  value={draft.name}
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Untertitel</Field.Label>
                <Input
                  onChange={(event) =>
                    setField('subtitle', event.target.value || null)
                  }
                  value={draft.subtitle ?? ''}
                />
              </Field.Root>
              <TagsInput.Root
                allowDuplicates={false}
                inputValue={tag}
                key={tagInputKey}
                onInputValueChange={({ inputValue }) => setTag(inputValue)}
                onValueChange={({ value }) => {
                  setField('tags', value)
                  if (value.length > (draft.tags?.length ?? 0)) {
                    setTag('')
                    focusTagInputAfterReset.current = true
                    setTagInputKey((key) => key + 1)
                  }
                }}
                value={draft.tags ?? []}
              >
                <TagsInput.Label>Tags</TagsInput.Label>
                <TagsInput.Control>
                  <TagsInput.Context>
                    {({ value }) =>
                      value.map((item, index) => (
                        <TagsInput.Item index={index} key={item} value={item}>
                          <TagsInput.ItemPreview>
                            <TagsInput.ItemText>{item}</TagsInput.ItemText>
                            <TagsInput.ItemDeleteTrigger
                              aria-label={`Tag ${item} entfernen`}
                            />
                          </TagsInput.ItemPreview>
                          <TagsInput.ItemInput />
                        </TagsInput.Item>
                      ))
                    }
                  </TagsInput.Context>
                  <TagsInput.Input
                    list="recipe-tag-suggestions"
                    placeholder="Tag hinzufügen"
                    ref={tagInputRef}
                  />
                </TagsInput.Control>
                <datalist id="recipe-tag-suggestions">
                  {availableTags.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </TagsInput.Root>
              <Field.Root>
                <Field.Label>Kategorie</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field
                    onChange={(event) =>
                      setField('category', event.target.value || null)
                    }
                    value={draft.category ?? ''}
                  >
                    <option value="">Keine</option>
                    {recipeCategories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.parent ? `Sonstiges / ${item.name}` : item.name}
                      </option>
                    ))}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Field.Root>
            </Stack>
            <Field.Root>
              <Field.Label>Rezeptbild</Field.Label>
              <FileUpload.Root
                accept={['image/jpeg', 'image/png', 'image/gif', 'image/webp']}
                disabled={pending}
                maxFileSize={10 * 1024 * 1024}
                maxFiles={1}
                onFileAccept={({ files }) => {
                  if (!files[0]) return
                  setError('')
                  setImage({ action: 'replace', file: files[0] })
                }}
                onFileReject={({ files }) => {
                  if (!files.length) return
                  const errors = files.flatMap((item) => item.errors)
                  setError(
                    errors.includes('FILE_TOO_LARGE')
                      ? 'Das Bild darf höchstens 10 MiB groß sein.'
                      : errors.includes('FILE_INVALID_TYPE')
                        ? 'Bitte wähle ein JPEG-, PNG-, GIF- oder WebP-Bild.'
                        : 'Das Bild konnte nicht ausgewählt werden.',
                  )
                }}
                translations={{ dropzone: 'Rezeptbild auswählen' }}
              >
                <FileUpload.HiddenInput aria-label="Rezeptbild" />
                {imageSelected ? (
                  <Stack gap={3}>
                    {imageUrl && (
                      <Image
                        alt="Vorschau des Rezeptbildes"
                        maxH="64"
                        maxW="full"
                        src={imageUrl}
                      />
                    )}
                    <HStack flexWrap="wrap">
                      <FileUpload.Trigger asChild>
                        <Button type="button" variant="outline">
                          Bild ändern
                        </Button>
                      </FileUpload.Trigger>
                      <Button
                        onClick={() =>
                          setImage(
                            initial.hasImage
                              ? { action: 'remove' }
                              : { action: 'keep' },
                          )
                        }
                        type="button"
                        variant="outline"
                      >
                        Bild entfernen
                      </Button>
                    </HStack>
                  </Stack>
                ) : (
                  <FileUpload.Dropzone py={8} w="full">
                    <LuImagePlus aria-hidden="true" size={32} />
                    <FileUpload.DropzoneContent>
                      <Text>Bild hierher ziehen oder durchsuchen</Text>
                      <Text color="fg.muted" fontSize="sm">
                        PNG, JPG, GIF oder WebP bis 10 MiB
                      </Text>
                    </FileUpload.DropzoneContent>
                  </FileUpload.Dropzone>
                )}
              </FileUpload.Root>
            </Field.Root>
          </SimpleGrid>
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
            <Field.Root>
              <Field.Label>Vorbereitungszeit</Field.Label>
              <Input
                onChange={(event) =>
                  setField('preparationTime', event.target.value || null)
                }
                value={draft.preparationTime ?? ''}
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Bewertung</Field.Label>
              <HStack alignItems="center" flexWrap="wrap" gap={3} minH="10">
                <RatingGroup.Root
                  aria-label="Bewertung"
                  colorPalette="orange"
                  count={5}
                  onValueChange={(event) =>
                    setField('rating', event.value || null)
                  }
                  size="lg"
                  value={draft.rating ?? 0}
                >
                  <RatingGroup.HiddenInput />
                  <RatingGroup.Control>
                    {Array.from({ length: 5 }, (_, index) => (
                      <RatingGroup.Item index={index + 1} key={index}>
                        <RatingGroup.ItemIndicator />
                      </RatingGroup.Item>
                    ))}
                  </RatingGroup.Control>
                </RatingGroup.Root>
                {draft.rating !== null && draft.rating !== undefined && (
                  <Button
                    onClick={() => setField('rating', null)}
                    size="xs"
                    variant="outline"
                  >
                    Bewertung entfernen
                  </Button>
                )}
              </HStack>
            </Field.Root>
            <Field.Root>
              <Field.Label>Back-/Kochzeit</Field.Label>
              <Input
                onChange={(event) =>
                  setField('cookingTime', event.target.value || null)
                }
                value={draft.cookingTime ?? ''}
              />
            </Field.Root>
            <Field.Root>
              <Field.Label id="recipe-difficulty-label">
                Schwierigkeit
              </Field.Label>
              <SegmentGroup.Root
                aria-labelledby="recipe-difficulty-label"
                onValueChange={({ value }) => {
                  if (
                    value === 'easy' ||
                    value === 'medium' ||
                    value === 'hard'
                  ) {
                    setField('difficulty', value)
                  }
                }}
                size="md"
                value={draft.difficulty ?? ''}
                width="full"
              >
                <SegmentGroup.Indicator />
                {difficultyOptions.map(({ label, value }) => (
                  <SegmentGroup.Item flex="1" key={value} value={value}>
                    <SegmentGroup.ItemText>{label}</SegmentGroup.ItemText>
                    <SegmentGroup.ItemHiddenInput />
                  </SegmentGroup.Item>
                ))}
              </SegmentGroup.Root>
            </Field.Root>
            <Field.Root>
              <Field.Label>Ruhezeit</Field.Label>
              <Input
                onChange={(event) =>
                  setField('restTime', event.target.value || null)
                }
                value={draft.restTime ?? ''}
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Anzahl der Portionen</Field.Label>
              <Input
                onChange={(event) =>
                  setField('servings', event.target.value || null)
                }
                value={draft.servings ?? ''}
              />
            </Field.Root>
          </SimpleGrid>
          <SimpleGrid alignItems="start" columns={{ base: 1, md: 2 }} gap={6}>
            <Stack gap={3}>
              <Heading as="h3" size="md">
                Zutaten
              </Heading>
              <IngredientTable
                disabled={pending}
                ingredients={draft.ingredients ?? []}
                key={editorKey}
                onChange={(ingredients) => setField('ingredients', ingredients)}
              />
            </Stack>
            <PreparationEditor
              disabled={pending}
              key={editorKey}
              onChange={(value) => setField('preparations', value)}
              value={draft.preparations ?? ''}
            />
          </SimpleGrid>
          <Field.Root>
            <Field.Label>Quelle</Field.Label>
            <Input
              onChange={(event) =>
                setField('source', event.target.value || null)
              }
              value={draft.source ?? ''}
            />
          </Field.Root>
          {syncStatus.failed && (
            <Alert.Root role="alert" status="warning">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  Rezepte werden gerade nicht synchronisiert.
                </Alert.Title>
                <Alert.Description>
                  Du kannst weiter an deinem Entwurf arbeiten. Speichern ist
                  erst wieder möglich, wenn die Synchronisierung automatisch
                  fortgesetzt wurde.
                </Alert.Description>
              </Alert.Content>
            </Alert.Root>
          )}
          {error && (
            <Text color="fg.error" role="alert">
              {error}
            </Text>
          )}
          {conflict && (
            <Button
              alignSelf="start"
              disabled={pending}
              loading={reloading}
              loadingText="Wird geladen …"
              onClick={() => void reload()}
              type="button"
              variant="outline"
            >
              Gespeicherte Version neu laden
            </Button>
          )}
          <FormActions>
            <Button
              disabled={pending}
              onClick={() => {
                if (!dirty || window.confirm(discardChangesMessage)) {
                  leaveApproved.current = true
                  setUnsaved(false)
                  onCancel()
                }
              }}
              type="button"
              variant="outline"
            >
              Abbrechen
            </Button>
            <Button
              disabled={pending || syncStatus.failed}
              loading={pending && !reloading}
              loadingText="Speichern …"
              type="submit"
            >
              Rezept speichern
            </Button>
          </FormActions>
        </Stack>
      </fieldset>
    </Box>
  )
}
