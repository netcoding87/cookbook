import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  FileUpload,
  Portal,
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
  children: React.ReactNode
  disabled: boolean
  onSelect: (photo: File) => void
}

/** One photo picker; the camera variant opens the device camera directly. */
function PhotoPicker({ capture, children, disabled, onSelect }: PickerProps) {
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
        <Button disabled={disabled} variant="outline" width="full">
          {children}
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
  const disabled = pending || syncFailed

  function select(photo: File) {
    setSelection((value) => value + 1)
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
              <Dialog.Title>Rezept aus Foto scannen</Dialog.Title>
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
                <Stack
                  direction={{ base: 'column', sm: 'row' }}
                  gap={2}
                  key={selection}
                >
                  <PhotoPicker
                    capture="environment"
                    disabled={disabled}
                    onSelect={select}
                  >
                    <LuCamera aria-hidden="true" />
                    Foto aufnehmen
                  </PhotoPicker>
                  <PhotoPicker disabled={disabled} onSelect={select}>
                    <LuImage aria-hidden="true" />
                    Foto auswählen
                  </PhotoPicker>
                </Stack>
                {pending && <Text role="status">Rezept wird erkannt …</Text>}
                {error && !(syncFailed && error === syncBlockedMessage) && (
                  <Alert.Root role="alert" status="error">
                    <Alert.Indicator />
                    <Alert.Description>{error}</Alert.Description>
                  </Alert.Root>
                )}
                {syncFailed && (
                  <Alert.Root status="warning">
                    <Alert.Indicator />
                    <Alert.Description>{syncBlockedMessage}</Alert.Description>
                  </Alert.Root>
                )}
                <Stack direction="row" justify="flex-end">
                  <Dialog.ActionTrigger asChild>
                    <Button disabled={pending} variant="outline">
                      Abbrechen
                    </Button>
                  </Dialog.ActionTrigger>
                </Stack>
              </Stack>
            </Dialog.Body>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
