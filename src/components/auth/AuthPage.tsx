import { useState } from 'react'
import {
  Box,
  Button,
  Container,
  Field,
  Heading,
  Input,
  Link,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react'
import { FaApple, FaGoogle, FaMicrosoft } from 'react-icons/fa'
import type { FormEvent } from 'react'
import type { IconType } from 'react-icons'
import { authClient } from '@/lib/auth-client'
import { getAuthErrorMessage } from '@/lib/auth-errors'
import { PasswordInput } from '@/components/ui/password-input'
import {
  getPasswordRequirements,
  isValidPassword,
  passwordMaxLength,
  passwordMinLength,
} from '@/lib/password-policy'

type AuthMode = 'sign-in' | 'sign-up'
type SocialProvider = 'google' | 'microsoft' | 'apple'

const socialProviders: Array<{
  id: SocialProvider
  label: string
  icon: IconType
}> = [
  { id: 'google', label: 'Google', icon: FaGoogle },
  { id: 'microsoft', label: 'Microsoft', icon: FaMicrosoft },
  { id: 'apple', label: 'Apple', icon: FaApple },
]

export function AuthPage() {
  const [mode, setMode] = useState<AuthMode>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [verificationSent, setVerificationSent] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const requirements = getPasswordRequirements(password)
  const passwordRequirements = [
    {
      label: `Mindestens ${passwordMinLength} Zeichen`,
      met: requirements.minLength,
    },
    { label: 'Mindestens ein Großbuchstabe', met: requirements.uppercase },
    { label: 'Mindestens ein Kleinbuchstabe', met: requirements.lowercase },
    { label: 'Mindestens eine Zahl', met: requirements.number },
  ]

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
          name: name.trim(),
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

  async function signInWithProvider(provider: SocialProvider) {
    setError('')
    setPending(true)
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: '/',
      })
      if (result.error) {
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

  if (verificationSent) {
    return (
      <Container maxW="md" py={{ base: 8, md: 16 }}>
        <Stack gap={6}>
          <Heading as="h1" size="xl">
            E-Mail bestätigen
          </Heading>
          <Text role="status">
            Bitte bestätige deine E-Mail-Adresse, bevor du dich anmeldest. Prüfe
            dein Postfach und den Spam-Ordner. Falls ein unbestätigtes Konto für{' '}
            {email.trim()} besteht, kannst du einen neuen Bestätigungslink
            anfordern.
          </Text>
          {error && (
            <Text color="fg.error" role="alert">
              {error}
            </Text>
          )}
          {verificationMessage && (
            <Text role="status">{verificationMessage}</Text>
          )}
          <Button
            disabled={pending}
            onClick={() => void resendVerification()}
            variant="outline"
          >
            Bestätigungslink erneut senden
          </Button>
          <Button
            colorPalette="green"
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
        </Stack>
      </Container>
    )
  }

  return (
    <Container maxW="md" py={{ base: 8, md: 16 }}>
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
            {mode === 'sign-up' && (
              <Field.Root required>
                <Field.Label>Name</Field.Label>
                <Input
                  autoComplete="name"
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </Field.Root>
            )}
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
                <Stack
                  as="ul"
                  fontSize="sm"
                  gap={1}
                  id="password-requirements"
                  listStyleType="none"
                >
                  {passwordRequirements.map(({ label, met }) => (
                    <Text
                      as="li"
                      color={met ? 'fg.success' : 'fg.muted'}
                      key={label}
                    >
                      <span aria-hidden="true">{met ? '✓' : '○'} </span>
                      <VisuallyHidden>
                        {met ? 'Erfüllt: ' : 'Noch offen: '}
                      </VisuallyHidden>
                      {label}
                    </Text>
                  ))}
                </Stack>
              )}
            </Field.Root>
            {error && (
              <Text color="fg.error" role="alert">
                {error}
              </Text>
            )}
            <Button colorPalette="green" disabled={pending} type="submit">
              {pending
                ? 'Bitte warten …'
                : mode === 'sign-in'
                  ? 'Anmelden'
                  : 'Registrieren'}
            </Button>
          </Stack>
        </Box>
        <Stack gap={3}>
          {socialProviders.map(({ id, label, icon: Icon }) => (
            <Button
              disabled={pending}
              key={id}
              onClick={() => void signInWithProvider(id)}
              variant="outline"
            >
              <Icon aria-hidden="true" focusable="false" />
              Mit {label} fortfahren
            </Button>
          ))}
        </Stack>
        <Text textAlign="center">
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
    </Container>
  )
}
