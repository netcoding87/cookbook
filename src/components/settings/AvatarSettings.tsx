import { useState } from 'react'
import { Button, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { AvatarEditorForm } from './AvatarEditorForm'
import { UserAvatar } from './UserAvatar'
import type { useAvatar } from './useAvatar'

type Props = {
  avatar: ReturnType<typeof useAvatar>
  email: string
  providerUrl: string | null | undefined
}

export function AvatarSettings({ avatar, email, providerUrl }: Props) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)

  async function remove() {
    setMessage('')
    setError('')
    setRemoving(true)
    try {
      await avatar.remove()
      setMessage('Dein Avatar wurde entfernt.')
    } catch (removeError) {
      console.error('Avatar konnte nicht entfernt werden:', removeError)
      setError(
        'Dein Avatar konnte nicht entfernt werden. Bitte versuche es erneut.',
      )
    } finally {
      setRemoving(false)
    }
  }

  return (
    <Stack gap={4}>
      <Heading as="h3" size="md">
        Avatar
      </Heading>
      <Flex align="center" flexWrap="wrap" gap={4}>
        <UserAvatar
          customUrl={avatar.url}
          email={email}
          providerUrl={providerUrl}
          size="2xl"
        />
        <AvatarEditorForm
          disabled={avatar.loading || removing}
          onMessage={(nextMessage) => {
            setError('')
            setMessage(nextMessage)
          }}
          onSave={avatar.save}
        />
        {avatar.url && (
          <Button
            colorPalette="red"
            disabled={avatar.loading}
            loading={removing}
            loadingText="Avatar wird entfernt …"
            onClick={() => void remove()}
            variant="ghost"
          >
            Avatar entfernen
          </Button>
        )}
      </Flex>
      {message && (
        <Text color="fg.success" role="status">
          {message}
        </Text>
      )}
      {error && (
        <Text color="fg.error" role="alert">
          {error}
        </Text>
      )}
    </Stack>
  )
}
