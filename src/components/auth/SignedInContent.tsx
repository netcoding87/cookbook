import { useEffect, useRef, useState } from 'react'
import {
  Box,
  Container,
  IconButton,
  Menu,
  Portal,
  Text,
} from '@chakra-ui/react'
import { Link as RouterLink, useLocation } from '@tanstack/react-router'
import { LuInfo, LuLogOut, LuSettings, LuUserRound } from 'react-icons/lu'
import { SignedInContext } from './SignedInContext'
import { RecipeScopeProvider } from './RecipeScopeContext'
import {
  UnsavedChangesContext,
  discardChangesMessage,
} from './UnsavedChangesContext'
import type { RecipeDraft } from '@/components/recipes/RecipeDraftContext'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'
import { Loading } from '@/components/Loading'
import {
  RecipeDraftContext,
  isRecipeDraftDirty,
  trackRecipeDraft,
} from '@/components/recipes/RecipeDraftContext'
import { RecipeFeedbackContext } from '@/components/recipes/RecipeFeedbackContext'
import { RecipeOverviewSearchContext } from '@/components/recipes/RecipeOverviewSearchContext'
import { UserAvatar } from '@/components/settings/UserAvatar'
import { useAvatar } from '@/components/settings/useAvatar'
import { AppHeader, AppPanel, AppShell } from '@/components/AppLayout'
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
  const recipeOverviewSearch = useRef<RecipeOverviewSearch>({})
  useEffect(() => trackRecipeDraft(recipeDraft), [])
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
    <AppShell>
      <AppHeader
        accountMenu={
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
        }
        homeLink
        status={
          signOutError && (
            <Container maxW="7xl" px={{ base: 4, sm: 6, lg: 8 }}>
              <Text color="red.200" mt={3} role="alert">
                {signOutError}
              </Text>
            </Container>
          )
        }
        title={pageTitle}
      />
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
              <RecipeOverviewSearchContext.Provider
                value={recipeOverviewSearch}
              >
                <RecipeFeedbackContext.Provider
                  value={{
                    message: recipeFeedback,
                    setMessage: setRecipeFeedback,
                  }}
                >
                  <RecipeScopeProvider sessionId={sessionId}>
                    <AppPanel>{children}</AppPanel>
                  </RecipeScopeProvider>
                </RecipeFeedbackContext.Provider>
              </RecipeOverviewSearchContext.Provider>
            </RecipeDraftContext.Provider>
          </UnsavedChangesContext.Provider>
        </SignedInContext.Provider>
      </Box>
    </AppShell>
  )
}
