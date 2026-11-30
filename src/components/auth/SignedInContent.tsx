import { useState } from 'react'
import {
  Container,
  Flex,
  IconButton,
  Link,
  Menu,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react'
import { Link as RouterLink } from '@tanstack/react-router'
import { LuLogOut, LuSettings, LuUserRound } from 'react-icons/lu'
import { SignedInContext } from './SignedInContext'
import { Loading } from './Loading'
import { UserAvatar } from '@/components/settings/UserAvatar'
import { useAvatar } from '@/components/settings/useAvatar'
import { ThemeSelect } from '@/components/ThemeSelect'
import { authClient } from '@/lib/auth-client'
import { getAuthErrorMessage } from '@/lib/auth-errors'

type Props = {
  email: string
  image: string | null | undefined
  name: string
  onAccountDeleted: (notificationSent: boolean) => void
  onPasswordChange: (changed: boolean) => void
  passwordChanged: boolean
  sessionId: string
  busy?: boolean
  statusContent?: React.ReactNode
  children: React.ReactNode
}

export function SignedInContent({
  email,
  image,
  name,
  onAccountDeleted,
  onPasswordChange,
  passwordChanged,
  sessionId,
  busy = false,
  statusContent,
  children,
}: Props) {
  const avatar = useAvatar(sessionId)
  const [signOutError, setSignOutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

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

  return (
    <Stack gap={0} minH="100dvh">
      <Container maxW="3xl" pt={{ base: 4, md: 6 }}>
        <Flex align="center" as="header" gap={2} justify="space-between">
          <Link
            _hover={{ textDecoration: 'none' }}
            color="fg"
            fontSize="lg"
            fontWeight="bold"
            gap={3}
            textDecoration="none"
            asChild
          >
            <RouterLink to="/">
              <img alt="" height="32" src="/cookbook.svg" width="32" />
              Cookbook
            </RouterLink>
          </Link>
          <Flex align="center" gap={3}>
            <ThemeSelect />
            <Menu.Root
              onSelect={({ value }) => {
                if (value === 'sign-out') void signOut()
              }}
              positioning={{ placement: 'bottom-end' }}
            >
              <Menu.Trigger asChild>
                <IconButton
                  aria-label="Benutzermenü"
                  disabled={busy || signingOut}
                  rounded="full"
                  variant="ghost"
                >
                  {busy ? (
                    <LuUserRound aria-hidden="true" />
                  ) : (
                    <UserAvatar
                      customUrl={avatar.url}
                      name={name}
                      providerUrl={image}
                      size="xs"
                    />
                  )}
                </IconButton>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content>
                    <Menu.Item asChild value="settings">
                      <RouterLink to="/settings">
                        <LuSettings aria-hidden="true" />
                        Einstellungen
                      </RouterLink>
                    </Menu.Item>
                    <Menu.Separator />
                    <Menu.Item disabled={signingOut} value="sign-out">
                      <LuLogOut aria-hidden="true" />
                      {signingOut ? 'Abmeldung …' : 'Abmelden'}
                    </Menu.Item>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </Flex>
        </Flex>
        {signOutError && (
          <Text color="fg.error" mt={3} role="alert">
            {signOutError}
          </Text>
        )}
      </Container>
      {statusContent ? (
        statusContent
      ) : busy || signingOut ? (
        <Loading />
      ) : (
        <SignedInContext.Provider
          value={{
            avatar,
            email,
            image,
            name,
            onAccountDeleted,
            onPasswordChange,
            passwordChanged,
            sessionId,
          }}
        >
          {children}
        </SignedInContext.Provider>
      )}
    </Stack>
  )
}
