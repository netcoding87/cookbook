import { useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  FileUpload,
  HStack,
  IconButton,
  Portal,
  Slider,
  Stack,
  Text,
} from '@chakra-ui/react'
import AvatarEditor, { useAvatarEditor } from 'react-avatar-editor'
import {
  LuImagePlus,
  LuMinus,
  LuPlus,
  LuRotateCcw,
  LuRotateCw,
  LuX,
} from 'react-icons/lu'

const maxFileSize = 10_000_000
const supportedTypes = ['image/jpeg', 'image/png', 'image/webp']

type Props = {
  disabled: boolean
  onMessage: (message: string) => void
  onSave: (image: Blob) => Promise<void>
}

export function AvatarEditorForm({ disabled, onMessage, onSave }: Props) {
  const editor = useAvatarEditor()
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [ready, setReady] = useState(false)
  const [scale, setScale] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  function close() {
    setOpen(false)
    setFile(null)
    setReady(false)
    setError('')
  }

  function selectFile(selected: File) {
    setError('')
    setReady(false)
    setPosition({ x: 0.5, y: 0.5 })
    setScale(1)
    setRotation(0)
    setFile(selected)
  }

  async function save() {
    setError('')
    setPending(true)
    try {
      const canvas = editor.getImageScaledToCanvas()
      if (!canvas) throw new Error('Das Bild ist noch nicht bereit.')
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result)
          else reject(new Error('Das Bild konnte nicht erstellt werden.'))
        }, 'image/png')
      })
      await onSave(blob)
      close()
      onMessage('Dein Avatar wurde gespeichert.')
    } catch (saveError) {
      console.error('Avatar konnte nicht gespeichert werden:', saveError)
      setError(
        'Dein Avatar konnte nicht gespeichert werden. Bitte versuche es erneut.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog.Root
      closeOnEscape={!pending}
      closeOnInteractOutside={!pending}
      onOpenChange={({ open: nextOpen }) => {
        if (pending) return
        if (nextOpen) {
          onMessage('')
          setOpen(true)
        } else {
          close()
        }
      }}
      open={open}
      scrollBehavior="inside"
      unmountOnExit
    >
      <Dialog.Trigger asChild>
        <Button disabled={disabled} variant="outline">
          Bearbeiten
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx={{ base: 2, sm: 4 }}>
            <Dialog.Header>
              <Dialog.Title>Avatar bearbeiten</Dialog.Title>
            </Dialog.Header>
            <Dialog.CloseTrigger asChild>
              <IconButton
                aria-label="Dialog schließen"
                disabled={Boolean(pending)}
                size="sm"
                variant="ghost"
              >
                <LuX aria-hidden="true" />
              </IconButton>
            </Dialog.CloseTrigger>
            <FileUpload.Root
              accept={supportedTypes}
              disabled={pending}
              display="contents"
              maxFileSize={maxFileSize}
              onFileAccept={({ files }) => {
                if (files[0]) selectFile(files[0])
              }}
              onFileReject={({ files }) => {
                if (!files.length) return
                const errors = files.flatMap((item) => item.errors)
                setError(
                  errors.includes('FILE_TOO_LARGE')
                    ? 'Das Bild darf höchstens 10 MB groß sein.'
                    : errors.includes('FILE_INVALID_TYPE')
                      ? 'Bitte wähle ein JPEG-, PNG- oder WebP-Bild.'
                      : errors.includes('TOO_MANY_FILES')
                        ? 'Bitte wähle nur ein Bild aus.'
                        : errors.includes('FILE_EXISTS')
                          ? 'Dieses Bild ist bereits ausgewählt.'
                          : 'Das Bild konnte nicht ausgewählt werden.',
                )
              }}
              translations={{ dropzone: 'Avatarbild auswählen' }}
              validate={(selected) =>
                supportedTypes.includes(selected.type)
                  ? null
                  : ['FILE_INVALID_TYPE']
              }
            >
              <FileUpload.HiddenInput />
              <Dialog.Body px={{ base: 4, sm: 6 }}>
                <Stack gap={4}>
                  {file && (
                    <Stack gap={3} maxW="272px" mx="auto" width="full">
                      <Box aspectRatio="1" maxW="272px" mx="auto" width="full">
                        <AvatarEditor
                          border={16}
                          borderRadius={999}
                          height="100%"
                          image={file}
                          onImageReady={() => setReady(true)}
                          onLoadFailure={() => {
                            setReady(false)
                            setError('Das Bild konnte nicht geöffnet werden.')
                          }}
                          onPositionChange={setPosition}
                          onRequestScaleChange={(value) =>
                            setScale(Math.max(1, Math.min(3, value)))
                          }
                          position={position}
                          ref={editor.ref}
                          rotate={rotation}
                          scale={scale}
                          width="100%"
                        />
                      </Box>
                      <Slider.Root
                        disabled={Boolean(pending)}
                        max={3}
                        min={1}
                        onValueChange={({ value }) => setScale(value[0])}
                        step={0.05}
                        value={[scale]}
                      >
                        <Slider.Label>Zoom</Slider.Label>
                        <HStack gap={3}>
                          <LuMinus aria-hidden="true" />
                          <Slider.Control>
                            <Slider.Track>
                              <Slider.Range />
                            </Slider.Track>
                            <Slider.Thumb index={0}>
                              <Slider.HiddenInput />
                            </Slider.Thumb>
                          </Slider.Control>
                          <LuPlus aria-hidden="true" />
                        </HStack>
                      </Slider.Root>
                      <Slider.Root
                        disabled={Boolean(pending)}
                        max={180}
                        min={-180}
                        onValueChange={({ value }) => setRotation(value[0])}
                        step={1}
                        value={[rotation]}
                      >
                        <Slider.Label>Drehung</Slider.Label>
                        <HStack gap={3}>
                          <LuRotateCcw aria-hidden="true" />
                          <Slider.Control>
                            <Slider.Track>
                              <Slider.Range />
                            </Slider.Track>
                            <Slider.Thumb index={0}>
                              <Slider.HiddenInput />
                            </Slider.Thumb>
                          </Slider.Control>
                          <LuRotateCw aria-hidden="true" />
                        </HStack>
                      </Slider.Root>
                    </Stack>
                  )}
                  {!file && (
                    <FileUpload.Dropzone py={8} width="full">
                      <LuImagePlus aria-hidden="true" size={32} />
                      <FileUpload.DropzoneContent>
                        <Text>Neues Bild auswählen oder hier ablegen</Text>
                        <Text color="fg.muted" fontSize="sm">
                          JPEG, PNG oder WebP, höchstens 10 MB.
                        </Text>
                      </FileUpload.DropzoneContent>
                    </FileUpload.Dropzone>
                  )}
                  {error && (
                    <Text color="fg.error" role="alert">
                      {error}
                    </Text>
                  )}
                </Stack>
              </Dialog.Body>
              <Dialog.Footer
                flexWrap="wrap"
                gap={2}
                px={{ base: 4, sm: 6 }}
                rowGap={{ base: 4, md: 2 }}
              >
                {file && (
                  <Box
                    display="flex"
                    justifyContent="center"
                    mr={{ md: 'auto' }}
                    width={{ base: 'full', md: 'auto' }}
                  >
                    <FileUpload.Trigger asChild>
                      <Button
                        disabled={pending}
                        maxW={{ base: '272px', md: 'none' }}
                        size="sm"
                        variant="outline"
                        width={{ base: 'full', md: 'auto' }}
                      >
                        Anderes Bild auswählen
                      </Button>
                    </FileUpload.Trigger>
                  </Box>
                )}
                <HStack
                  flexWrap="wrap"
                  gap={2}
                  justify="flex-end"
                  width={{ base: 'full', md: 'auto' }}
                >
                  <Button
                    disabled={Boolean(pending)}
                    onClick={close}
                    variant="outline"
                  >
                    Abbrechen
                  </Button>
                  <Button
                    disabled={!file || !ready}
                    loading={Boolean(pending)}
                    loadingText="Avatar wird gespeichert …"
                    onClick={() => void save()}
                  >
                    Avatar speichern
                  </Button>
                </HStack>
              </Dialog.Footer>
            </FileUpload.Root>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
