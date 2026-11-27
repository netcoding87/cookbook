import { useState } from 'react'
import { Box, Button, Container, Stack, Text } from '@chakra-ui/react'
import { AuthPage } from './AuthPage'
import { RecipesPage } from '@/components/recipes/RecipesPage'
import { ThemeSelect } from '@/components/ThemeSelect'
import { authClient } from '@/lib/auth-client'
import { getAuthErrorMessage } from '@/lib/auth-errors'

export function AuthenticatedApp() {
  const {
    data: session,
    isPending,
    error: sessionError,
  } = authClient.useSession()
  const [signOutError, setSignOutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [confirmingDeletion, setConfirmingDeletion] = useState(false)
  const [deletionPending, setDeletionPending] = useState(false)
  const [deletionMessage, setDeletionMessage] = useState('')
  const [deletionError, setDeletionError] = useState('')

  async function signOut() {
    setSignOutError('')
    setSigningOut(true)
    try {
      const result = await authClient.signOut()
      if (result.error) {
        setSignOutError(
          getAuthErrorMessage(
            result.error,
            'Die Abmeldung ist fehlgeschlagen.',
          ),
        )
      }
    } catch {
      setSignOutError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setSigningOut(false)
    }
  }

  async function requestAccountDeletion() {
    setDeletionError('')
    setDeletionMessage('')
    setDeletionPending(true)
    try {
      const result = await authClient.deleteUser({ callbackURL: '/' })
      if (result.error) {
        setDeletionError(
          getAuthErrorMessage(
            result.error,
            'Die Löschbestätigung konnte nicht gesendet werden.',
          ),
        )
        return
      }

      setConfirmingDeletion(false)
      setDeletionMessage(
        result.data.message === 'Verification email sent'
          ? `Ein Bestätigungslink wurde an ${session?.user.email} gesendet. Dein Konto und deine Rezepte bleiben bis zur Bestätigung erhalten.`
          : 'Dein Konto wurde gelöscht. Du kannst dich nicht mehr anmelden.',
      )
    } catch {
      setDeletionError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setDeletionPending(false)
    }
  }

  if (isPending) {
    return (
      <Container maxW="md" py={{ base: 8, md: 16 }}>
        <Text role="status">Sitzung wird geladen …</Text>
      </Container>
    )
  }

  if (sessionError) {
    return (
      <Container maxW="md" py={{ base: 8, md: 16 }}>
        <Text color="fg.error" role="alert">
          Die Sitzung konnte nicht geladen werden. Bitte lade die Seite erneut.
        </Text>
      </Container>
    )
  }

  if (!session?.user.emailVerified) {
    return <AuthPage />
  }

  return (
    <Stack gap={0}>
      <Container maxW="3xl" pt={{ base: 4, md: 6 }}>
        <Stack
          alignItems={{ base: 'start', md: 'center' }}
          direction={{ base: 'column', md: 'row' }}
          justifyContent="space-between"
        >
          <Text>{session.user.email}</Text>
          <Stack direction={{ base: 'column', md: 'row' }} gap={2}>
            <ThemeSelect />
            <Button
              colorPalette="red"
              onClick={() => {
                setDeletionError('')
                setDeletionMessage('')
                setConfirmingDeletion(true)
              }}
              variant="outline"
            >
              Konto löschen
            </Button>
            <Button disabled={signingOut} onClick={() => void signOut()}>
              {signingOut ? 'Abmeldung …' : 'Abmelden'}
            </Button>
          </Stack>
        </Stack>
        {signOutError && (
          <Text color="fg.error" mt={3} role="alert">
            {signOutError}
          </Text>
        )}
        {confirmingDeletion && (
          <Box borderWidth="1px" mt={4} p={4} rounded="md">
            <Stack gap={3}>
              <Text>
                Das Löschen entfernt dein Konto und alle deine Rezepte
                dauerhaft. Zur Bestätigung senden wir einen Link an{' '}
                {session.user.email}; öffne ihn in diesem Browser, um die
                Löschung abzuschließen.
              </Text>
              {deletionError && (
                <Text color="fg.error" role="alert">
                  {deletionError}
                </Text>
              )}
              <Stack direction={{ base: 'column', md: 'row' }} gap={2}>
                <Button
                  disabled={deletionPending}
                  onClick={() => setConfirmingDeletion(false)}
                  variant="outline"
                >
                  Abbrechen
                </Button>
                <Button
                  colorPalette="red"
                  disabled={deletionPending}
                  onClick={() => void requestAccountDeletion()}
                >
                  {deletionPending
                    ? 'Bestätigung wird gesendet …'
                    : 'Löschung bestätigen'}
                </Button>
              </Stack>
            </Stack>
          </Box>
        )}
        {deletionMessage && (
          <Text color="fg.success" mt={3} role="status">
            {deletionMessage}
          </Text>
        )}
      </Container>
      <RecipesPage />
    </Stack>
  )
}
