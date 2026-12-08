import { useRef, useState } from 'react'
import {
  Box,
  Container,
  Flex,
  Grid,
  Heading,
  IconButton,
  Link,
  Menu,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react'
import { Link as RouterLink, useLocation } from '@tanstack/react-router'
import { LuInfo, LuLogOut, LuSettings, LuUserRound } from 'react-icons/lu'
import { SignedInContext } from './SignedInContext'
import { Loading } from './Loading'
import {
  UnsavedChangesContext,
  discardChangesMessage,
} from './UnsavedChangesContext'
import type { RecipeDraft } from '@/components/recipes/RecipeDraftContext'
import {
  RecipeDraftContext,
  isRecipeDraftDirty,
} from '@/components/recipes/RecipeDraftContext'
import { RecipeFeedbackContext } from '@/components/recipes/RecipeFeedbackContext'
import { UserAvatar } from '@/components/settings/UserAvatar'
import { useAvatar } from '@/components/settings/useAvatar'
import { ThemeSelect } from '@/components/ThemeSelect'
import { authClient } from '@/lib/auth-client'
import { getAuthErrorMessage } from '@/lib/auth-errors'

type Props = {
  email: string
  image: string | null | undefined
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
  onAccountDeleted,
  onPasswordChange,
  passwordChanged,
  sessionId,
  busy = false,
  statusContent,
  children,
}: Props) {
  const avatar = useAvatar(sessionId)
  const pathname = useLocation().pathname
  const [signOutError, setSignOutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [recipeFeedback, setRecipeFeedback] = useState('')
  const recipeDraft = useRef<RecipeDraft | null>(null)
  const hidePrivateContent = busy || signingOut || Boolean(statusContent)
  const pageTitle =
    pathname === '/about'
      ? 'Über Cookbook'
      : pathname === '/settings'
        ? 'Einstellungen'
        : pathname === '/new'
          ? 'Rezept anlegen'
          : pathname.endsWith('/edit')
            ? 'Rezept bearbeiten'
            : 'Rezepte'

  async function signOut() {
    if (
      (hasUnsavedChanges ||
        (recipeDraft.current && isRecipeDraftDirty(recipeDraft.current))) &&
      !window.confirm(discardChangesMessage)
    )
      return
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
    <Stack bg="taupe.100" gap={0} minH="100dvh" _dark={{ bg: 'taupe.900' }}>
      <Box bg="taupe.800" pb={{ base: 24, md: 32 }}>
        <Box bg="taupe.800">
          <Container maxW="7xl" px={{ base: 0, sm: 6, lg: 8 }}>
            <Grid
              alignItems="center"
              borderBottomColor="whiteAlpha.100"
              borderBottomWidth="1px"
              columnGap={6}
              h={16}
              px={{ base: 4, sm: 0 }}
              templateColumns="minmax(0, 1fr) auto"
            >
              <Link
                _hover={{ textDecoration: 'none' }}
                asChild
                color="white"
                fontFamily="'Gloria Hallelujah', cursive"
                fontSize="lg"
                fontWeight="bold"
                gap={3}
                textDecoration="none"
              >
                <RouterLink to="/">
                  <img alt="" height="32" src="/cookbook.svg" width="32" />
                  Cookbook
                </RouterLink>
              </Link>
              <Flex align="center" gap={2}>
                <ThemeSelect />
                <Menu.Root
                  onSelect={({ value }) => {
                    if (value === 'sign-out') void signOut()
                  }}
                  positioning={{ placement: 'bottom-end' }}
                >
                  <Menu.Trigger asChild>
                    <IconButton
                      _hover={{ bg: 'whiteAlpha.100' }}
                      aria-label="Benutzermenü"
                      color="white"
                      disabled={busy || signingOut}
                      rounded="full"
                      variant="ghost"
                    >
                      {busy ? (
                        <LuUserRound aria-hidden="true" />
                      ) : (
                        <UserAvatar
                          customUrl={avatar.url}
                          email={email}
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
                        <Menu.Item asChild value="about">
                          <RouterLink to="/about">
                            <LuInfo aria-hidden="true" />
                            Über Cookbook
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
            </Grid>
          </Container>
          {signOutError && (
            <Container maxW="7xl" px={{ base: 4, sm: 6, lg: 8 }}>
              <Text color="red.200" mt={3} role="alert">
                {signOutError}
              </Text>
            </Container>
          )}
        </Box>
        <Box as="header" py={{ base: 6, md: 10 }}>
          <Container maxW="7xl" px={{ base: 4, sm: 6, lg: 8 }}>
            <Heading as="h1" color="white" size="2xl">
              {pageTitle}
            </Heading>
          </Container>
        </Box>
      </Box>
      {statusContent}
      {(busy || signingOut) && !statusContent && <Loading />}
      <Box
        aria-hidden={hidePrivateContent}
        display={hidePrivateContent ? 'none' : 'block'}
        inert={hidePrivateContent}
      >
        <SignedInContext.Provider
          value={{
            avatar,
            email,
            image,
            onAccountDeleted,
            onPasswordChange,
            passwordChanged,
            sessionId,
          }}
        >
          <UnsavedChangesContext.Provider value={setHasUnsavedChanges}>
            <RecipeDraftContext.Provider value={recipeDraft}>
              <RecipeFeedbackContext.Provider
                value={{
                  message: recipeFeedback,
                  setMessage: setRecipeFeedback,
                }}
              >
                <Box as="main" mt={{ base: -24, md: -32 }} position="relative">
                  <Container maxW="7xl" pb={12} px={{ base: 4, sm: 6, lg: 8 }}>
                    <Box
                      bg="bg.panel"
                      px={{ base: 5, sm: 6 }}
                      py={6}
                      rounded="lg"
                      shadow="sm"
                    >
                      {children}
                    </Box>
                  </Container>
                </Box>
              </RecipeFeedbackContext.Provider>
            </RecipeDraftContext.Provider>
          </UnsavedChangesContext.Provider>
        </SignedInContext.Provider>
      </Box>
    </Stack>
  )
}
