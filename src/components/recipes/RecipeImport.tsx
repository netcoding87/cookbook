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
  Dialog,
  Field,
  Input,
  Link,
  Portal,
  Span,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { RecipePhotoImportDialog } from './RecipePhotoImport'
import { storeImportedRecipeDraft } from './importedRecipeDraft'
import type { RecipeScope } from '@/db/collections'
import type { RecipeImportResult } from '@/lib/recipe-import/model'
import { initialRecipeSyncStatus, syncBlockedMessage } from '@/db/collections'
import { parseImportUrl } from '@/lib/recipe-import/link'
import { downscalePhoto } from '@/lib/recipe-import/photo-downscale'
import {
  RecipeImportError,
  recipeImportErrorMessages,
} from '@/lib/recipe-import/model'
import { FormActions } from '@/components/FormActions'

type ImportOutcome = 'imported' | 'declined' | 'failed' | 'cancelled'

/**
 * Runs a link or photo import and stores the result as the new-recipe draft.
 * A running import can be cancelled; it then leaves the draft, the error and
 * the feedback untouched, even when its response still arrives.
 */
export function useRecipeImport(scope: RecipeScope, onImported: () => void) {
  const cache = useContext(RecipeDraftContext)
  const feedback = useContext(RecipeFeedbackContext)
  if (!cache) throw new Error('Recipe draft context is unavailable')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)
  const controller = useRef<AbortController | null>(null)
  // Leaving the page cancels a running import, so no draft is stored later.
  useEffect(() => () => controller.current?.abort(), [])
  const syncFailed = useSyncExternalStore(
    scope.subscribeToSync,
    () => scope.getSyncStatus().failed,
    () => initialRecipeSyncStatus.failed,
  )

  async function execute(
    load: (signal: AbortSignal) => Promise<RecipeImportResult>,
  ): Promise<ImportOutcome> {
    if (scope.getSyncStatus().failed) {
      setError(syncBlockedMessage)
      return 'failed'
    }
    const current = new AbortController()
    controller.current = current
    running.current = true
    setPending(true)
    setError('')
    try {
      const result = await load(current.signal)
      if (current.signal.aborted) return 'cancelled'
      if (scope.getSyncStatus().failed) {
        setError(syncBlockedMessage)
        return 'failed'
      }
      if (!storeImportedRecipeDraft(cache!, result)) return 'declined'
      feedback?.setMessage('')
      onImported()
      return 'imported'
    } catch (cause) {
      if (current.signal.aborted) return 'cancelled'
      setError(
        cause instanceof RecipeImportError ||
          (cause instanceof Error && cause.message === syncBlockedMessage)
          ? cause.message
          : recipeImportErrorMessages.unexpected,
      )
      return 'failed'
    } finally {
      // A cancelled import already released the state; a newer import may
      // own it now.
      if (controller.current === current) {
        controller.current = null
        running.current = false
        setPending(false)
      }
    }
  }

  /** Cancels the running import, if any, and clears its state. */
  function cancel() {
    const current = controller.current
    if (!current) return
    controller.current = null
    current.abort()
    running.current = false
    setPending(false)
    setError('')
  }

  /** Imports a recipe from a link. */
  async function run(link: string): Promise<ImportOutcome> {
    if (running.current) return 'failed'
    if (!parseImportUrl(link)) {
      setError(recipeImportErrorMessages['invalid-url'])
      return 'failed'
    }
    return execute((signal) => scope.importRecipe(link.trim(), signal))
  }

  /** Downscales a photo in the browser and imports the recognized recipe. */
  async function runPhoto(photo: Blob): Promise<ImportOutcome> {
    if (running.current) return 'failed'
    return execute(async (signal) => {
      const scaled = await downscalePhoto(photo)
      signal.throwIfAborted()
      return scope.importRecipePhoto(scaled, signal)
    })
  }

  return { cancel, error, pending, run, runPhoto, setError, syncFailed }
}

type FormProps = {
  actions?: React.ReactNode
  onUrlChange: (url: string) => void
  recipeImport: ReturnType<typeof useRecipeImport>
  url: string
}

/** Link field with inline errors; the link is kept for a retry. */
export function RecipeImportForm({
  actions,
  onUrlChange,
  recipeImport,
  url,
}: FormProps) {
  const { error, pending, run, setError, syncFailed } = recipeImport

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void run(url)
      }}
    >
      <Stack gap={4}>
        <Field.Root invalid={Boolean(error)}>
          <Field.Label>Link zum Rezept</Field.Label>
          <Input
            autoComplete="off"
            disabled={pending}
            inputMode="url"
            onChange={(event) => {
              onUrlChange(event.target.value)
              if (error) setError('')
            }}
            placeholder="https://"
            type="url"
            value={url}
          />
          <Field.HelperText>
            Funktioniert mit den meisten Rezeptseiten und geteilten Rezepten
          </Field.HelperText>
          {error && <Field.ErrorText>{error}</Field.ErrorText>}
        </Field.Root>
        {syncFailed && (
          <Alert.Root status="warning">
            <Alert.Indicator />
            <Alert.Description>{syncBlockedMessage}</Alert.Description>
          </Alert.Root>
        )}
        <FormActions>
          {actions}
          <Button
            disabled={syncFailed}
            loading={pending}
            loadingText="Wird importiert …"
            type="submit"
          >
            Importieren
          </Button>
        </FormActions>
      </Stack>
    </form>
  )
}

function shareLinkFor(token: string) {
  return new URL(`/share/${encodeURIComponent(token)}`, window.location.origin)
    .href
}

type SectionProps = {
  onImported: () => void
  photoImportEnabled?: boolean
  scope: RecipeScope
}

/**
 * Import entry above the form for a new recipe; the link is entered in a
 * dialog that closes after a successful import. A share token passed in
 * history state by the shared-recipe page is imported once automatically.
 */
export function RecipeImportSection({
  onImported,
  photoImportEnabled = false,
  scope,
}: SectionProps) {
  const navigate = useNavigate()
  const stateToken = useRouterState({
    select: (state) => state.location.state.importShareToken,
  })
  const [open, setOpen] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [url, setUrl] = useState('')
  const recipeImport = useRecipeImport(scope, () => {
    setOpen(false)
    setPhotoOpen(false)
    onImported()
  })
  const { cancel, error, pending, run, setError } = recipeImport
  const [shareToken, setShareToken] = useState<string | null>(null)
  const started = useRef(false)

  async function importSharedRecipe(token: string) {
    const outcome = await run(shareLinkFor(token))
    if (outcome !== 'failed') setShareToken(null)
  }

  useEffect(() => {
    if (!stateToken || started.current) return
    started.current = true
    setShareToken(stateToken)
    // Clear the token from the history entry before importing, so neither a
    // reload nor a later visit of this entry imports it again.
    void navigate({ to: '/new', replace: true, state: {} }).then(() =>
      importSharedRecipe(stateToken),
    )
    // Runs once per page visit, guarded by `started`.
  }, [stateToken])

  return (
    <Stack gap={3}>
      {shareToken &&
        (pending || !error ? (
          <Text role="status">Das geteilte Rezept wird übernommen …</Text>
        ) : (
          <Alert.Root role="alert" status="error">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{error}</Alert.Description>
              <Stack direction="row" gap={2} mt={2}>
                <Button
                  onClick={() => void importSharedRecipe(shareToken)}
                  size="sm"
                >
                  Erneut versuchen
                </Button>
                <Button
                  onClick={() => {
                    setShareToken(null)
                    setError('')
                  }}
                  size="sm"
                  variant="outline"
                >
                  Verwerfen
                </Button>
              </Stack>
            </Alert.Content>
          </Alert.Root>
        ))}
      <Text color="fg.muted" fontSize="sm">
        <Span display={{ base: 'block', md: 'inline' }}>
          Rezept schon vorhanden?
        </Span>{' '}
        <Link
          asChild
          color="fg.info"
          textDecoration="underline"
          whiteSpace="nowrap"
        >
          <button
            aria-haspopup="dialog"
            disabled={pending}
            onClick={() => {
              setShareToken(null)
              setError('')
              setOpen(true)
            }}
            type="button"
          >
            Aus Link importieren
          </button>
        </Link>
        {photoImportEnabled && (
          <>
            {' oder '}
            <Link
              asChild
              color="fg.info"
              textDecoration="underline"
              whiteSpace="nowrap"
            >
              <button
                aria-haspopup="dialog"
                disabled={pending}
                onClick={() => {
                  setShareToken(null)
                  setError('')
                  setPhotoOpen(true)
                }}
                type="button"
              >
                aus Foto importieren
              </button>
            </Link>
          </>
        )}
      </Text>
      {photoImportEnabled && (
        <RecipePhotoImportDialog
          onOpenChange={setPhotoOpen}
          open={photoOpen}
          recipeImport={recipeImport}
        />
      )}
      <Dialog.Root
        lazyMount
        onExitComplete={() => setError('')}
        onOpenChange={({ open: next }) => {
          // Closing during an import cancels it.
          if (!next) cancel()
          setOpen(next)
        }}
        open={open}
        unmountOnExit
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content mx={4}>
              <Dialog.Header>
                <Dialog.Title>Rezept aus Link importieren</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body pb={6}>
                <Stack gap={4}>
                  <Dialog.Description>
                    Das Rezept ersetzt den Inhalt des Formulars. Du kannst es
                    prüfen und ergänzen, bevor du es speicherst.
                  </Dialog.Description>
                  <RecipeImportForm
                    actions={
                      <Dialog.ActionTrigger asChild>
                        <Button variant="outline">Abbrechen</Button>
                      </Dialog.ActionTrigger>
                    }
                    onUrlChange={setUrl}
                    recipeImport={recipeImport}
                    url={url}
                  />
                </Stack>
              </Dialog.Body>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </Stack>
  )
}
