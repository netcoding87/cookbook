import { useEffect, useState } from 'react'
import { Box, Button, Field, Heading, Stack, Text } from '@chakra-ui/react'
import { z } from 'zod'
import type { FormEvent } from 'react'
import { ErrorState } from '@/components/ErrorState'
import { PasswordInput } from '@/components/ui/password-input'
import { authClient } from '@/lib/auth-client'
import { getAuthErrorMessage } from '@/lib/auth-errors'
import { PasswordRequirements } from '@/components/auth/PasswordRequirements'
import { isValidPassword, passwordMaxLength } from '@/lib/password-policy'
import { FormActions } from '@/components/FormActions'

const availabilitySchema = z.object({ hasPassword: z.boolean() })

export function PasswordSettings({
  onPasswordChange,
  passwordChanged,
  sessionId,
}: {
  onPasswordChange: (changed: boolean) => void
  passwordChanged: boolean
  sessionId: string
}) {
  const [hasPassword, setHasPassword] = useState<boolean | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setError('')
    async function load() {
      try {
        const response = await fetch('/api/account/password', {
          cache: 'no-store',
          headers: { 'X-Cookbook-Session': sessionId },
          signal: controller.signal,
        })
        if (!response.ok)
          throw new Error(`Password status failed (${response.status})`)
        const result = availabilitySchema.parse(await response.json())
        if (active) setHasPassword(result.hasPassword)
      } catch (loadError) {
        if (!active) return
        console.error('Passwortstatus konnte nicht geladen werden:', loadError)
        setError('Die Passworteinstellungen konnten nicht geladen werden.')
      }
    }
    void load()
    return () => {
      active = false
      controller.abort()
    }
  }, [sessionId, loadAttempt])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    onPasswordChange(false)
    if (!isValidPassword(newPassword)) {
      setError(
        newPassword.length > passwordMaxLength
          ? `Das Passwort darf höchstens ${passwordMaxLength} Zeichen lang sein.`
          : 'Das neue Passwort erfüllt nicht alle Anforderungen.',
      )
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Die neuen Passwörter stimmen nicht überein.')
      return
    }
    setPending(true)
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
        fetchOptions: { headers: { 'X-Cookbook-Session': sessionId } },
      })
      if (result.error) {
        setError(
          getAuthErrorMessage(
            result.error,
            'Das Passwort konnte nicht geändert werden.',
          ),
        )
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onPasswordChange(true)
    } catch (changeError) {
      console.error('Passwort konnte nicht geändert werden:', changeError)
      setError(
        'Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuche es erneut.',
      )
    } finally {
      setPending(false)
    }
  }

  if (error && hasPassword === null) {
    return (
      <ErrorState
        action={
          <Button
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
            size="sm"
          >
            Erneut versuchen
          </Button>
        }
        category="unexpected"
        description={error}
        headingAs="h2"
        title="Passworteinstellungen nicht verfügbar."
        variant="section"
      />
    )
  }
  if (!hasPassword) return null

  return (
    <Stack gap={4}>
      <Heading as="h2" size="lg">
        Passwort ändern
      </Heading>
      <Box as="form" onSubmit={(event) => void submit(event)}>
        <Stack gap={4}>
          <Field.Root required>
            <Field.Label>Aktuelles Passwort</Field.Label>
            <PasswordInput
              autoComplete="current-password"
              disabled={pending}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              value={currentPassword}
            />
          </Field.Root>
          <Field.Root required>
            <Field.Label>Neues Passwort</Field.Label>
            <PasswordInput
              aria-describedby="new-password-requirements"
              autoComplete="new-password"
              disabled={pending}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              value={newPassword}
            />
          </Field.Root>
          <Field.Root required>
            <Field.Label>Neues Passwort wiederholen</Field.Label>
            <PasswordInput
              aria-describedby="new-password-requirements"
              autoComplete="new-password"
              disabled={pending}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              value={confirmPassword}
            />
            <PasswordRequirements
              confirmation={confirmPassword}
              id="new-password-requirements"
              password={newPassword}
            />
          </Field.Root>
          {error && (
            <Text color="fg.error" role="alert">
              {error}
            </Text>
          )}
          {passwordChanged && (
            <Text color="fg.success" role="status">
              Dein Passwort wurde geändert.
            </Text>
          )}
          <FormActions>
            <Button
              loading={pending}
              loadingText="Passwort wird geändert …"
              type="submit"
            >
              Passwort ändern
            </Button>
          </FormActions>
        </Stack>
      </Box>
    </Stack>
  )
}
