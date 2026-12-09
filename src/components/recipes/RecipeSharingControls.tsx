import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Button,
  Input,
  InputGroup,
  Portal,
  Stack,
  Switch,
  Text,
  Toast,
  Toaster,
  createToaster,
} from '@chakra-ui/react'
import type { RecipeScope } from '@/db/collections'
import { initialRecipeSyncStatus, syncBlockedMessage } from '@/db/collections'

type ShareState = Awaited<ReturnType<RecipeScope['getRecipeShare']>>

export function RecipeSharingControls({
  recipeId,
  scope,
}: {
  recipeId: string
  scope: RecipeScope
}) {
  const [share, setShare] = useState<ShareState | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const syncStatus = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncStatus,
    () => initialRecipeSyncStatus,
  )
  const [toaster] = useState(() =>
    createToaster({ placement: 'bottom-end', duration: 3000, max: 1 }),
  )
  const copyRequest = useRef(0)
  const identity = useRef({ recipeId, scope })
  const switchInput = useRef<HTMLInputElement>(null)
  identity.current = { recipeId, scope }

  useLayoutEffect(() => {
    // Chakra's hidden input uses defaultChecked even when the switch is controlled.
    if (switchInput.current)
      switchInput.current.checked = share?.enabled ?? false
  })

  useEffect(() => {
    let active = true
    setShare(null)
    setError('')
    setBusy(false)
    toaster.dismiss()
    void scope.getRecipeShare(recipeId).then(
      (state) => {
        if (active) setShare(state)
      },
      (cause: unknown) => {
        console.error('Rezeptfreigabe konnte nicht geladen werden:', cause)
        if (active) setError('Rezeptfreigabe konnte nicht geladen werden.')
      },
    )
    return () => {
      active = false
      copyRequest.current += 1
    }
  }, [recipeId, scope, toaster])

  async function changeSharing(enabled: boolean) {
    const isCurrent = () =>
      identity.current.recipeId === recipeId && identity.current.scope === scope
    copyRequest.current += 1
    toaster.dismiss()
    if (scope.getSyncStatus().failed) {
      setError(syncBlockedMessage)
      return
    }
    setBusy(true)
    setError('')
    try {
      const state = await scope.setRecipeShare(recipeId, enabled)
      if (isCurrent()) setShare(state)
    } catch (cause) {
      console.error('Rezeptfreigabe konnte nicht gespeichert werden:', cause)
      if (isCurrent())
        setError('Rezeptfreigabe konnte nicht gespeichert werden.')
    } finally {
      if (isCurrent()) setBusy(false)
    }
  }

  async function copyLink(link: string) {
    const requestId = ++copyRequest.current
    const isCurrent = () =>
      identity.current.recipeId === recipeId &&
      identity.current.scope === scope &&
      copyRequest.current === requestId
    setError('')
    toaster.dismiss()
    try {
      await navigator.clipboard.writeText(link)
      if (isCurrent())
        toaster.create({ title: 'Link kopiert.', type: 'success' })
    } catch (cause) {
      console.error('Rezeptlink konnte nicht kopiert werden:', cause)
      if (isCurrent()) setError('Rezeptlink konnte nicht kopiert werden.')
    }
  }

  const link =
    share?.enabled && typeof window !== 'undefined'
      ? new URL(
          `/share/${encodeURIComponent(share.token)}`,
          window.location.origin,
        ).href
      : ''

  return (
    <Stack gap={2}>
      <Switch.Root
        checked={share?.enabled ?? false}
        disabled={!share || busy || syncStatus.failed}
        onCheckedChange={({ checked }) => void changeSharing(checked)}
      >
        <Switch.HiddenInput ref={switchInput} />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>Rezept über Link teilen</Switch.Label>
      </Switch.Root>
      <Text color="fg.muted" fontSize="sm">
        Jeder mit dem Link kann das Rezept sehen und weitergeben.
      </Text>
      {link && (
        <InputGroup
          endElement={
            <Button
              aria-label="Link kopieren"
              onClick={() => void copyLink(link)}
              size="xs"
              variant="subtle"
            >
              Kopieren
            </Button>
          }
          endElementProps={{ pointerEvents: 'auto' }}
        >
          <Input aria-label="Rezeptlink" pe="24" readOnly value={link} />
        </InputGroup>
      )}
      {error && (
        <Text color="fg.error" role="alert">
          {error}
        </Text>
      )}
      <Portal>
        <Toaster
          data-print-hide
          label="Benachrichtigungen"
          maxW="calc(100vw - 2rem)"
          toaster={toaster}
          w="sm"
        >
          {(toast) => (
            <Toast.Root key={toast.id}>
              <Toast.Indicator />
              <Toast.Title>{toast.title}</Toast.Title>
            </Toast.Root>
          )}
        </Toaster>
      </Portal>
    </Stack>
  )
}
