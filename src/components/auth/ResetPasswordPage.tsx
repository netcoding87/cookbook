import { useState } from 'react'
import {
  Box,
  Button,
  Field,
  Heading,
  Link,
  Stack,
  Text,
} from '@chakra-ui/react'
import { ErrorState } from '@/components/ErrorState'
import { PasswordInput } from '@/components/ui/password-input'
import { authClient } from '@/lib/auth-client'
import { isValidPassword, passwordMaxLength } from '@/lib/password-policy'
import { FormActions } from '@/components/FormActions'
import { PasswordRequirements } from './PasswordRequirements'
import { AuthLayout } from './AuthPage'
import type { FormEvent } from 'react'

export function ResetPasswordPage({ token }: { token: string | null }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [invalidLink, setInvalidLink] = useState(!token)
  const [complete, setComplete] = useState(false)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!isValidPassword(password)) {
      setError(
        password.length > passwordMaxLength
          ? `Das Passwort darf höchstens ${passwordMaxLength} Zeichen lang sein.`
          : 'Das Passwort erfüllt nicht alle Anforderungen.',
      )
      return
    }
    if (!password || password !== confirmation) {
      setError('Die Passwörter müssen übereinstimmen.')
      return
    }
    if (!token) {
      setInvalidLink(true)
      return
    }
    setPending(true)
    try {
      const result = await authClient.resetPassword({
        token,
        newPassword: password,
      })
      if (result.error) {
        if (result.error.code === 'INVALID_TOKEN') {
          setInvalidLink(true)
        } else {
          setError(
            'Das Passwort konnte nicht zurückgesetzt werden. Bitte versuche es erneut.',
          )
        }
        return
      }
      setPassword('')
      setConfirmation('')
      setComplete(true)
    } catch {
      setError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthLayout>
      <Stack gap={6}>
        <Heading as="h1" size="xl">
          Passwort zurücksetzen
        </Heading>
        {invalidLink ? (
          <ErrorState
            action={
              <Button asChild>
                <a href="/forgot-password">Neuen Link anfordern</a>
              </Button>
            }
            category="unavailable"
            description="Dieser Link ist ungültig, abgelaufen oder wurde bereits verwendet."
            title="Der Link ist nicht mehr gültig."
            variant="section"
          />
        ) : complete ? (
          <>
            <Text role="status">
              Dein Passwort wurde zurückgesetzt. Bitte melde dich erneut an.
            </Text>
            <Link asChild color="fg.info" textDecoration="underline">
              <a href="/">Zur Anmeldung</a>
            </Link>
          </>
        ) : (
          <Box as="form" onSubmit={submit}>
            <Stack gap={4}>
              <Field.Root required>
                <Field.Label>Neues Passwort</Field.Label>
                <PasswordInput
                  autoComplete="new-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  value={password}
                />
              </Field.Root>
              <Field.Root required>
                <Field.Label>Neues Passwort bestätigen</Field.Label>
                <PasswordInput
                  aria-describedby="reset-password-requirements"
                  autoComplete="new-password"
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                  value={confirmation}
                />
                <PasswordRequirements
                  confirmation={confirmation}
                  id="reset-password-requirements"
                  password={password}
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
                  Passwort zurücksetzen
                </Button>
              </FormActions>
            </Stack>
          </Box>
        )}
      </Stack>
    </AuthLayout>
  )
}
