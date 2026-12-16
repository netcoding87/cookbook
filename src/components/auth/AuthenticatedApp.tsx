import { useEffect, useRef, useState } from 'react'
import { Box, Button, Container, Heading, Stack, Text } from '@chakra-ui/react'
import { getGlobalBroadcastChannel } from 'better-auth/client'
import { AuthPage } from './AuthPage'
import { SignedInContent } from './SignedInContent'
import { Loading } from '@/components/Loading'
import { ErrorState } from '@/components/ErrorState'
import { authClient } from '@/lib/auth-client'
import { FormActions } from '@/components/FormActions'

export function AuthenticatedApp({ children }: { children: React.ReactNode }) {
  const {
    data: session,
    isPending,
    isRefetching,
    error: sessionError,
    refetch,
  } = authClient.useSession()
  const lastSessionId = useRef<string | null>(null)
  const lastVerifiedSession = useRef<typeof session>(null)
  const hasShownAuth = useRef(false)
  const [needsSessionCheck, setNeedsSessionCheck] = useState(
    () => !navigator.onLine || document.visibilityState !== 'visible',
  )
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [passwordChangedSessionId, setPasswordChangedSessionId] = useState<
    string | null
  >(null)
  const [deletionResult, setDeletionResult] = useState<{
    sessionId: string
    notificationSent: boolean
  } | null>(null)
  const latestSessionId = useRef<string | null>(null)
  if (session?.session.id) latestSessionId.current = session.session.id
  const revalidateRef = useRef<() => void>(() => {})

  useEffect(() => {
    let revision = 0
    let mounted = true
    function revalidate() {
      const current = ++revision
      setNeedsSessionCheck(true)
      setOffline(!navigator.onLine)
      if (!navigator.onLine || document.visibilityState !== 'visible') return
      void refetch().then(
        () => {
          if (mounted && revision === current) setNeedsSessionCheck(false)
        },
        (error: unknown) => {
          console.error('Sitzung konnte nicht überprüft werden:', error)
          if (mounted && revision === current) setOffline(true)
        },
      )
    }
    revalidateRef.current = revalidate

    document.addEventListener('visibilitychange', revalidate)
    window.addEventListener('offline', revalidate)
    window.addEventListener('online', revalidate)
    return () => {
      mounted = false
      revalidateRef.current = () => {}
      document.removeEventListener('visibilitychange', revalidate)
      window.removeEventListener('offline', revalidate)
      window.removeEventListener('online', revalidate)
    }
  }, [refetch])

  useEffect(() => {
    if (
      offline ||
      needsSessionCheck ||
      isPending ||
      isRefetching ||
      sessionError
    )
      return
    lastVerifiedSession.current = session?.user.emailVerified ? session : null
    const id = session?.session.id ?? null
    if (id && id !== lastSessionId.current) {
      getGlobalBroadcastChannel().post({
        event: 'session',
        data: { trigger: 'getSession' },
        clientId: crypto.randomUUID(),
      })
    }
    lastSessionId.current = id
  }, [
    session,
    isPending,
    isRefetching,
    sessionError,
    offline,
    needsSessionCheck,
  ])

  const busy =
    offline ||
    isPending ||
    isRefetching ||
    needsSessionCheck ||
    Boolean(sessionError)
  const visibleSession = busy ? lastVerifiedSession.current : session
  const statusContent =
    offline || sessionError ? (
      <Container maxW="2xl" py={{ base: 8, md: 16 }}>
        <ErrorState
          action={
            <Button onClick={() => revalidateRef.current()}>
              Erneut versuchen
            </Button>
          }
          category={offline ? 'connection' : 'unexpected'}
          description={
            offline
              ? 'Die Sitzung konnte nicht überprüft werden. Bitte überprüfe deine Internetverbindung.'
              : 'Die Sitzung konnte nicht geladen werden. Bitte versuche es erneut.'
          }
          headingAs="h1"
          title={
            offline ? 'Keine Verbindung.' : 'Die Sitzung ist nicht verfügbar.'
          }
        />
      </Container>
    ) : undefined

  if (
    deletionResult &&
    latestSessionId.current === deletionResult.sessionId &&
    (!session?.session.id || session.session.id === deletionResult.sessionId)
  ) {
    return (
      <Container maxW="md" py={{ base: 8, md: 16 }}>
        <Stack gap={4}>
          <Heading as="h1" size="lg">
            Konto gelöscht
          </Heading>
          <Text role="status">
            Dein Konto und alle deine Rezepte wurden endgültig gelöscht.
          </Text>
          {!deletionResult.notificationSent && (
            <Text color="fg.error" role="alert">
              Die Bestätigungsmail konnte nicht versendet werden. Dein Konto
              wurde trotzdem gelöscht.
            </Text>
          )}
          <FormActions>
            <Button onClick={() => setDeletionResult(null)}>
              Zur Anmeldung
            </Button>
          </FormActions>
        </Stack>
      </Container>
    )
  }

  if (!visibleSession?.user.emailVerified) {
    if (!busy) hasShownAuth.current = true
    return (
      <>
        {busy && (statusContent ?? <Loading fullPage />)}
        {hasShownAuth.current && (
          <Box
            aria-hidden={busy}
            display={busy ? 'none' : 'block'}
            inert={busy}
          >
            <AuthPage />
          </Box>
        )}
      </>
    )
  }

  hasShownAuth.current = false
  return (
    <SignedInContent
      busy={busy}
      statusContent={statusContent}
      email={visibleSession.user.email}
      image={visibleSession.user.image}
      key={visibleSession.session.id}
      onAccountDeleted={(notificationSent) => {
        const deletedSessionId = visibleSession.session.id
        if (latestSessionId.current === deletedSessionId) {
          setDeletionResult({ sessionId: deletedSessionId, notificationSent })
          setNeedsSessionCheck(true)
          void refetch().then(
            () => setNeedsSessionCheck(false),
            (error: unknown) => {
              console.error('Sitzung konnte nicht überprüft werden:', error)
              setOffline(true)
            },
          )
        }
        getGlobalBroadcastChannel().post({
          event: 'session',
          data: { trigger: 'getSession' },
          clientId: crypto.randomUUID(),
        })
      }}
      onPasswordChange={(changed) =>
        setPasswordChangedSessionId(changed ? visibleSession.session.id : null)
      }
      passwordChanged={passwordChangedSessionId === visibleSession.session.id}
      sessionId={visibleSession.session.id}
    >
      {children}
    </SignedInContent>
  )
}
