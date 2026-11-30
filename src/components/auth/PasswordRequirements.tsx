import { Stack, Text, VisuallyHidden } from '@chakra-ui/react'
import {
  getPasswordRequirements,
  passwordMinLength,
} from '@/lib/password-policy'

export function PasswordRequirements({
  id,
  password,
  confirmation,
}: {
  id: string
  password: string
  confirmation?: string
}) {
  const requirements = getPasswordRequirements(password)
  const items = [
    {
      label: `Mindestens ${passwordMinLength} Zeichen`,
      met: requirements.minLength,
    },
    { label: 'Mindestens ein Großbuchstabe', met: requirements.uppercase },
    { label: 'Mindestens ein Kleinbuchstabe', met: requirements.lowercase },
    { label: 'Mindestens eine Zahl', met: requirements.number },
  ]
  if (confirmation !== undefined) {
    items.push({
      label: 'Passwörter stimmen überein',
      met: password.length > 0 && password === confirmation,
    })
  }

  return (
    <Stack as="ul" fontSize="sm" gap={1} id={id} listStyleType="none">
      {items.map(({ label, met }) => (
        <Text as="li" color={met ? 'fg.success' : 'fg.muted'} key={label}>
          <span aria-hidden="true">{met ? '✓' : '○'} </span>
          <VisuallyHidden>{met ? 'Erfüllt: ' : 'Noch offen: '}</VisuallyHidden>
          {label}
        </Text>
      ))}
    </Stack>
  )
}
