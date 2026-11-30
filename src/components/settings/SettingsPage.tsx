import { useRef, useState } from 'react'
import { z } from 'zod'
import {
  Button,
  Container,
  Dialog,
  Field,
  Heading,
  Input,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react'
import { AvatarSettings } from './AvatarSettings'
import { PasswordSettings } from './PasswordSettings'
import { useSignedIn } from '@/components/auth/SignedInContext'
import { getAuthErrorMessage } from '@/lib/auth-errors'

const deletionResultSchema = z.object({
  success: z.literal(true),
  notificationSent: z.boolean(),
})
const deletionErrorSchema = z.object({ code: z.string().optional() })

export function SettingsPage() {
  const {
    avatar,
    email,
    image,
    name,
    onAccountDeleted,
    onPasswordChange,
    passwordChanged,
    sessionId,
  } = useSignedIn()
  const [confirmingDeletion, setConfirmingDeletion] = useState(false)
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [deletionPending, setDeletionPending] = useState(false)
  const [deletionError, setDeletionError] = useState('')
  const cancelDeletionRef = useRef<HTMLButtonElement>(null)

  async function requestAccountDeletion() {
    if (deletionPending) return
    if (confirmationEmail !== email) {
      setDeletionError('Die E-Mail-Adresse stimmt nicht überein.')
      return
    }
    setDeletionError('')
    setDeletionPending(true)
    try {
      const response = await fetch('/api/auth/delete-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Cookbook-Session': sessionId,
        },
        body: JSON.stringify({ confirmationEmail }),
      })
      const body: unknown = await response.json()
      if (!response.ok) {
        const error = deletionErrorSchema.safeParse(body)
        setDeletionError(
          getAuthErrorMessage(
            response.status >= 500
              ? { code: 'DELETION_RESULT_UNKNOWN' }
              : error.success
                ? error.data
                : {},
            'Das Konto konnte nicht gelöscht werden. Bitte versuche es erneut.',
          ),
        )
        return
      }

      const result = deletionResultSchema.parse(body)
      onAccountDeleted(result.notificationSent)
    } catch (error) {
      console.error(
        'Ergebnis der Kontolöschung konnte nicht geprüft werden:',
        error,
      )
      setDeletionError(
        'Das Ergebnis der Löschung konnte nicht geprüft werden. Bitte prüfe, ob du dich noch anmelden kannst.',
      )
    } finally {
      setDeletionPending(false)
    }
  }

  return (
    <Container maxW="3xl" py={8}>
      <Stack gap={8}>
        <Heading as="h1">Einstellungen</Heading>
        <Stack as="section" gap={4}>
          <Heading as="h2" size="lg">
            Profil
          </Heading>
          <Field.Root>
            <Field.Label>E-Mail-Adresse</Field.Label>
            <Input disabled type="email" value={email} />
          </Field.Root>
          <AvatarSettings avatar={avatar} name={name} providerUrl={image} />
        </Stack>
        <PasswordSettings
          onPasswordChange={onPasswordChange}
          passwordChanged={passwordChanged}
          sessionId={sessionId}
        />
        <Stack
          as="section"
          bg="bg.error"
          borderColor="border.error"
          borderWidth="1px"
          gap={3}
          p={4}
          rounded="md"
        >
          <Heading as="h2" size="lg">
            Konto löschen
          </Heading>
          <Text color="fg.muted" fontSize="sm" lineHeight="tall">
            Du möchtest dein Konto löschen? Diese Aktion kann nicht rückgängig
            gemacht werden. Dein Konto und alle deine Rezepte werden dauerhaft
            gelöscht.
          </Text>
          <Dialog.Root
            closeOnEscape={!deletionPending}
            closeOnInteractOutside={!deletionPending}
            initialFocusEl={() => cancelDeletionRef.current}
            onOpenChange={({ open }) => {
              if (deletionPending) return
              setConfirmingDeletion(open)
              setConfirmationEmail('')
              setDeletionError('')
            }}
            open={confirmingDeletion}
            role="alertdialog"
          >
            <Dialog.Trigger asChild>
              <Button alignSelf="end" colorPalette="red" variant="outline">
                Konto löschen
              </Button>
            </Dialog.Trigger>
            <Portal>
              <Dialog.Backdrop />
              <Dialog.Positioner>
                <Dialog.Content mx={4}>
                  <Dialog.Header>
                    <Dialog.Title>Konto löschen</Dialog.Title>
                  </Dialog.Header>
                  <Dialog.Body>
                    <Stack gap={4}>
                      <Dialog.Description>
                        Bist du dir wirklich sicher, dein Konto endgültig zu
                        löschen? Die Löschung deines Kontos kann nicht
                        rückgängig gemacht werden. Dein Konto und alle deine
                        Rezepte werden dauerhaft gelöscht. Gib bitte deine
                        E-Mail-Adresse ein, um die endgültige Löschung deines
                        Kontos zu bestätigen.
                      </Dialog.Description>
                      <Field.Root required>
                        <Field.Label>
                          E-Mail-Adresse zur Bestätigung
                        </Field.Label>
                        <Input
                          autoComplete="email"
                          disabled={deletionPending}
                          onChange={(event) =>
                            setConfirmationEmail(event.target.value)
                          }
                          value={confirmationEmail}
                        />
                      </Field.Root>
                      {deletionError && (
                        <Text color="fg.error" role="alert">
                          {deletionError}
                        </Text>
                      )}
                    </Stack>
                  </Dialog.Body>
                  <Dialog.Footer
                    alignItems={{ base: 'end', sm: 'center' }}
                    flexDir={{ base: 'column', sm: 'row' }}
                    gap={2}
                  >
                    <Dialog.ActionTrigger asChild>
                      <Button
                        disabled={deletionPending}
                        ref={cancelDeletionRef}
                        variant="outline"
                      >
                        Abbrechen
                      </Button>
                    </Dialog.ActionTrigger>
                    <Button
                      colorPalette="red"
                      disabled={deletionPending || confirmationEmail !== email}
                      onClick={() => void requestAccountDeletion()}
                    >
                      {deletionPending
                        ? 'Konto wird gelöscht …'
                        : 'Konto endgültig löschen'}
                    </Button>
                  </Dialog.Footer>
                </Dialog.Content>
              </Dialog.Positioner>
            </Portal>
          </Dialog.Root>
        </Stack>
      </Stack>
    </Container>
  )
}
