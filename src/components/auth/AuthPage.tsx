import { useState } from 'react'
import {
  Box,
  Button,
  Field,
  Flex,
  Heading,
  Input,
  Link,
  Stack,
  Text,
} from '@chakra-ui/react'
import type { FormEvent, ReactNode } from 'react'
import { authClient } from '@/lib/auth-client'
import { getAuthErrorMessage } from '@/lib/auth-errors'
import { PasswordInput } from '@/components/ui/password-input'
import { ThemeSelect } from '@/components/ThemeSelect'
import { VerificationIllustration } from '@/components/auth/VerificationIllustration'
import { PasswordRequirements } from '@/components/auth/PasswordRequirements'
import {
  getPasswordRequirements,
  isValidPassword,
  passwordMaxLength,
} from '@/lib/password-policy'
import { FormActions } from '@/components/FormActions'

type AuthMode = 'sign-in' | 'sign-up'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Flex minH="100dvh">
      <Flex
        as="main"
        direction="column"
        flexShrink={0}
        minH="100dvh"
        width={{ base: 'full', md: '45%', lg: '38%' }}
      >
        <Flex justify="end" pt={4} px={4}>
          <ThemeSelect />
        </Flex>
        <Flex align="center" flex="1" px={{ base: 6, md: 10, lg: 14 }} py={10}>
          <Box maxW="sm" mx="auto" width="full">
            {children}
          </Box>
        </Flex>
      </Flex>
      <Box
        aria-hidden="true"
        backgroundImage="url('/login-image.jpg')"
        backgroundPosition="center"
        backgroundSize="cover"
        display={{ base: 'none', md: 'block' }}
        flex="1"
      />
    </Flex>
  )
}

export function AuthPage({
  initialRecovery = false,
}: {
  initialRecovery?: boolean
}) {
  const [mode, setMode] = useState<AuthMode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [verificationSent, setVerificationSent] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [recovering, setRecovering] = useState(initialRecovery)
  const [recoveryRequested, setRecoveryRequested] = useState(false)
  const requirements = getPasswordRequirements(password)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (mode === 'sign-up' && !isValidPassword(password)) {
      setError(
        requirements.maxLength
          ? 'Das Passwort erfüllt nicht alle Anforderungen.'
          : `Das Passwort darf höchstens ${passwordMaxLength} Zeichen lang sein.`,
      )
      return
    }
    setPending(true)

    try {
      if (mode === 'sign-up') {
        const result = await authClient.signUp.email({
          name: email.trim(),
          email: email.trim(),
          password,
        })
        if (result.error) {
          setError(
            getAuthErrorMessage(
              result.error,
              'Die Registrierung ist fehlgeschlagen. Bitte versuche es erneut.',
            ),
          )
          return
        }
        setVerificationSent(true)
        return
      }

      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: '/',
      })
      if (result.error) {
        if (result.error.code === 'EMAIL_NOT_VERIFIED') {
          setVerificationSent(true)
          return
        }
        setError(
          getAuthErrorMessage(
            result.error,
            'Die Anmeldung ist fehlgeschlagen. Bitte versuche es erneut.',
          ),
        )
      }
    } catch {
      setError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setPending(false)
    }
  }

  async function resendVerification() {
    setError('')
    setVerificationMessage('')
    setPending(true)
    try {
      const result = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: '/',
      })
      if (result.error) {
        setError(
          getAuthErrorMessage(
            result.error,
            'Der Bestätigungslink konnte nicht gesendet werden. Bitte versuche es erneut.',
          ),
        )
        return
      }
      setVerificationMessage(
        'Falls ein unbestätigtes Konto für diese E-Mail-Adresse besteht, wurde ein Bestätigungslink gesendet.',
      )
    } catch {
      setError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setPending(false)
    }
  }

  async function requestPasswordReset(event: FormEvent) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const result = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: '/reset-password',
      })
      if (result.error) {
        setError(
          'Die Anfrage konnte nicht verarbeitet werden. Bitte versuche es erneut.',
        )
        return
      }
      setRecoveryRequested(true)
    } catch {
      setError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setPending(false)
    }
  }

  if (recovering) {
    return (
      <AuthLayout>
        <Stack gap={6}>
          <Heading as="h1" size="xl">
            Passwort vergessen
          </Heading>
          {recoveryRequested ? (
            <Text role="status">
              Falls ein Konto für diese E-Mail-Adresse besteht, erhältst du
              einen Link zum Zurücksetzen. Bitte prüfe auch deinen Spam-Ordner.
            </Text>
          ) : (
            <Box as="form" onSubmit={requestPasswordReset}>
              <Stack gap={4}>
                <Text>
                  Gib deine E-Mail-Adresse ein, um einen Link zum Zurücksetzen
                  deines Passworts anzufordern.
                </Text>
                <Field.Root required>
                  <Field.Label>E-Mail-Adresse</Field.Label>
                  <Input
                    autoComplete="email"
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    type="email"
                    value={email}
                  />
                </Field.Root>
                {error && (
                  <Text color="fg.error" role="alert">
                    {error}
                  </Text>
                )}
                <FormActions stacked>
                  <Button
                    loading={pending}
                    loadingText="Bitte warten …"
                    type="submit"
                  >
                    Link anfordern
                  </Button>
                </FormActions>
              </Stack>
            </Box>
          )}
          <FormActions stacked>
            <Button
              disabled={pending}
              onClick={() => {
                if (initialRecovery) {
                  window.location.assign('/')
                  return
                }
                setRecovering(false)
                setRecoveryRequested(false)
                setError('')
              }}
              variant="outline"
            >
              Zur Anmeldung
            </Button>
          </FormActions>
        </Stack>
      </AuthLayout>
    )
  }

  if (verificationSent) {
    return (
      <AuthLayout>
        <Stack gap={6}>
          <VerificationIllustration />
          <Heading as="h1" mt={6} size="xl">
            E-Mail bestätigen
          </Heading>
          <Text role="status">
            {mode === 'sign-up' &&
              'Du erhältst eine E-Mail mit einem Bestätigungslink. '}
            Öffne den Link, um dein Konto vor der Anmeldung freizuschalten.
            Prüfe dein Postfach und ggf. den Spam-Ordner. Falls du keine Mail
            erhalten hast, kannst du einen neuen Bestätigungslink anfordern.
          </Text>
          {error && (
            <Text color="fg.error" role="alert">
              {error}
            </Text>
          )}
          {verificationMessage && (
            <Text role="status">{verificationMessage}</Text>
          )}
          <FormActions stacked>
            <Button
              loading={pending}
              loadingText="Bitte warten …"
              onClick={() => void resendVerification()}
              variant="outline"
            >
              Bestätigungslink erneut senden
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setVerificationSent(false)
                setError('')
                setVerificationMessage('')
                setShowPassword(false)
                setMode('sign-in')
              }}
            >
              Zur Anmeldung
            </Button>
          </FormActions>
        </Stack>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <Stack gap={6}>
        <Stack gap={2}>
          <Heading as="h1" size="2xl">
            Cookbook
          </Heading>
          <Text color="fg.muted">
            {mode === 'sign-in'
              ? 'Melde dich an, um deine Rezepte zu sehen.'
              : 'Erstelle ein Konto für deine persönlichen Rezepte.'}
          </Text>
        </Stack>
        <Heading as="h2" size="lg">
          {mode === 'sign-in' ? 'Anmelden' : 'Konto erstellen'}
        </Heading>
        <Box as="form" onSubmit={submit}>
          <Stack gap={4}>
            <Field.Root required>
              <Field.Label>E-Mail-Adresse</Field.Label>
              <Input
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </Field.Root>
            <Field.Root required>
              <Field.Label>Passwort</Field.Label>
              <PasswordInput
                aria-describedby={
                  mode === 'sign-up' ? 'password-requirements' : undefined
                }
                autoComplete={
                  mode === 'sign-in' ? 'current-password' : 'new-password'
                }
                onChange={(event) => setPassword(event.target.value)}
                onVisibleChange={setShowPassword}
                required
                value={password}
                visible={showPassword}
              />
              {mode === 'sign-up' && (
                <PasswordRequirements
                  id="password-requirements"
                  password={password}
                />
              )}
            </Field.Root>
            {mode === 'sign-in' && (
              <Link
                asChild
                alignSelf="end"
                color="fg.info"
                textDecoration="underline"
              >
                <button
                  onClick={() => {
                    setError('')
                    setRecovering(true)
                  }}
                  type="button"
                >
                  Passwort vergessen?
                </button>
              </Link>
            )}
            {error && (
              <Text color="fg.error" role="alert">
                {error}
              </Text>
            )}
            <FormActions stacked>
              <Button
                loading={pending}
                loadingText="Bitte warten …"
                type="submit"
              >
                {mode === 'sign-in' ? 'Anmelden' : 'Registrieren'}
              </Button>
            </FormActions>
          </Stack>
        </Box>
        <Text color="fg.muted" textAlign="center">
          {mode === 'sign-in' ? 'Noch kein Konto? ' : 'Schon registriert? '}
          <Link asChild color="fg.info" textDecoration="underline">
            <button
              onClick={() => {
                setError('')
                setShowPassword(false)
                setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
              }}
              type="button"
            >
              {mode === 'sign-in' ? 'Registrieren' : 'Anmelden'}
            </button>
          </Link>
        </Text>
      </Stack>
    </AuthLayout>
  )
}
