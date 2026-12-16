import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  FileUpload,
  Portal,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react'
import { LuCamera, LuImage } from 'react-icons/lu'
import type { useRecipeImport } from './RecipeImport'
import { syncBlockedMessage } from '@/db/collections'

type Props = {
  onOpenChange: (open: boolean) => void
  open: boolean
  recipeImport: ReturnType<typeof useRecipeImport>
}

type PickerProps = {
  capture?: 'environment'
  disabled: boolean
  icon: React.ReactNode
  label: string
  loading: boolean
  onSelect: (photo: File) => void
  variant: 'outline' | 'solid'
}

type PhotoSource = 'camera' | 'file'

/**
 * One photo picker; the camera variant opens the device camera directly. The
 * label stays the accessible name while the loading spinner hides the text.
 */
function PhotoPicker({
  capture,
  disabled,
  icon,
  label,
  loading,
  onSelect,
  variant,
}: PickerProps) {
  return (
    <FileUpload.Root
      accept="image/*"
      capture={capture}
      disabled={disabled}
      maxFiles={1}
      onFileAccept={({ files }) => {
        if (files[0]) onSelect(files[0])
      }}
      width="auto"
    >
      <FileUpload.HiddenInput />
      <FileUpload.Trigger asChild>
        <Button
          aria-label={label}
          disabled={disabled}
          loading={loading}
          variant={variant}
          width="full"
        >
          {icon}
          {label}
        </Button>
      </FileUpload.Trigger>
    </FileUpload.Root>
  )
}

/**
 * Dialog for importing a recipe from one photo, taken with the camera or
 * chosen from the device. It stays open with an inline error after a failed
 * import and closes after a successful one.
 */
export function RecipePhotoImportDialog({
  onOpenChange,
  open,
  recipeImport,
}: Props) {
  const { error, pending, runPhoto, setError, syncFailed } = recipeImport
  // Remounts the pickers after each selection so the same photo can be
  // chosen again for a retry.
  const [selection, setSelection] = useState(0)
  // The picker that started the running import shows the loading state.
  const [source, setSource] = useState<PhotoSource | null>(null)
  const disabled = pending || syncFailed

  function select(nextSource: PhotoSource, photo: File) {
    setSelection((value) => value + 1)
    setSource(nextSource)
    void runPhoto(photo)
  }

  return (
    <Dialog.Root
      closeOnEscape={!pending}
      closeOnInteractOutside={!pending}
      lazyMount
      onExitComplete={() => setError('')}
      onOpenChange={({ open: next }) => {
        if (!pending) onOpenChange(next)
      }}
      open={open}
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx={4}>
            <Dialog.Header>
              <Dialog.Title>Rezept aus Foto importieren</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body pb={6}>
              <Stack gap={4}>
                <Dialog.Description>
                  Fotografiere ein Rezept aus einem Kochbuch, einer Zeitschrift
                  oder eine handgeschriebene Rezeptkarte. Das Rezept ersetzt den
                  Inhalt des Formulars. Du kannst es prüfen und ergänzen, bevor
                  du es speicherst.
                </Dialog.Description>
                <Text color="fg.muted" fontSize="sm">
                  Das Foto wird zur Texterkennung an einen Erkennungsdienst
                  gesendet und nicht gespeichert. Am besten gelingt ein gut
                  beleuchtetes, gerades Foto von genau einem Rezept.
                </Text>
                {pending && (
                  <Alert.Root role="status" status="info">
                    <Alert.Indicator>
                      <Spinner size="sm" />
                    </Alert.Indicator>
                    <Alert.Title>Rezept wird erkannt …</Alert.Title>
                  </Alert.Root>
                )}
                {error && !(syncFailed && error === syncBlockedMessage) && (
                  <Alert.Root role="alert" status="error">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>Rezepterkennung fehlgeschlagen</Alert.Title>
                      <Alert.Description>{error}</Alert.Description>
                    </Alert.Content>
                  </Alert.Root>
                )}
                {syncFailed && (
                  <Alert.Root status="warning">
                    <Alert.Indicator />
                    <Alert.Description>{syncBlockedMessage}</Alert.Description>
                  </Alert.Root>
                )}
                <Stack
                  direction={{ base: 'column-reverse', md: 'row' }}
                  gap={2}
                  justify="flex-end"
                  key={selection}
                >
                  <Dialog.ActionTrigger asChild>
                    <Button disabled={pending} variant="outline">
                      Abbrechen
                    </Button>
                  </Dialog.ActionTrigger>
                  <PhotoPicker
                    disabled={disabled}
                    loading={pending && source === 'file'}
                    onSelect={(photo) => select('file', photo)}
                    icon={<LuImage aria-hidden="true" />}
                    label="Foto auswählen"
                    variant="outline"
                  />
                  <PhotoPicker
                    capture="environment"
                    disabled={disabled}
                    loading={pending && source === 'camera'}
                    onSelect={(photo) => select('camera', photo)}
                    icon={<LuCamera aria-hidden="true" />}
                    label="Foto aufnehmen"
                    variant="solid"
                  />
                </Stack>
              </Stack>
            </Dialog.Body>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
