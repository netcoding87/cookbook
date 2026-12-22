import { useEffect, useState } from 'react'
import { Button, Link, Separator, Stack, Text } from '@chakra-ui/react'
import { useNavigate } from '@tanstack/react-router'
import { LuBookmarkPlus } from 'react-icons/lu'
import { AppHeader, AppPanel, AppShell } from '@/components/AppLayout'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { authClient } from '@/lib/auth-client'
import { recipeSchema } from '@/lib/recipe'
import { RecipeEmptyState } from './RecipeEmptyState'
import { RecipeContent } from './RecipeContent'
import type { Recipe } from '@/lib/recipe'

export function SharedRecipePage({
  metadataError = false,
  token,
}: {
  metadataError?: boolean
  token: string
}) {
  const [result, setResult] = useState<
    | { token: string; status: 'unavailable' }
    | { token: string; status: 'error' }
    | { token: string; status: 'success'; recipe: Recipe }
    | null
  >(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const navigate = useNavigate()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const signedIn = Boolean(session?.user.emailVerified)

  useEffect(() => {
    const controller = new AbortController()
    setResult(null)
    async function load() {
      try {
        const url = new URL('/api/shared-recipe', window.location.origin)
        url.searchParams.set('token', token)
        const response = await fetch(url, {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (response.status === 404) {
          if (!controller.signal.aborted)
            setResult({
              token,
              status: 'unavailable',
            })
          return
        }
        if (!response.ok) throw new Error('Public recipe request failed')
        const data: unknown = await response.json()
        const recipe = recipeSchema.parse(data)
        if (!controller.signal.aborted)
          setResult({ token, status: 'success', recipe })
      } catch {
        if (controller.signal.aborted) return
        console.error('Geteiltes Rezept konnte nicht geladen werden.')
        setResult({
          token,
          status: 'error',
        })
      }
    }
    void load()
    return () => controller.abort()
  }, [token, loadAttempt])

  const current =
    result?.token === token
      ? result
      : metadataError
        ? { token, status: 'error' as const }
        : null
  return (
    <AppShell>
      <AppHeader />
      <AppPanel>
        {!current ? (
          <Loading label="Rezept wird geladen …" />
        ) : current.status === 'unavailable' ? (
          <RecipeEmptyState
            description="Der Link ist ungültig oder das Rezept wird nicht mehr geteilt."
            headingAs="h1"
            illustration="/illustrations/unavailable-recipe.svg"
            title="Das geteilte Rezept ist nicht verfügbar."
          />
        ) : current.status === 'error' ? (
          <ErrorState
            action={
              <Button onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
                Erneut versuchen
              </Button>
            }
            category="unexpected"
            description="Beim Laden des geteilten Rezepts ist ein Fehler aufgetreten."
            headingAs="h1"
            title="Das geteilte Rezept konnte nicht geladen werden."
          />
        ) : (
          <Stack gap={6}>
            <RecipeContent
              headingAs="h1"
              imageSrc={`/api/shared-recipe-image?token=${encodeURIComponent(token)}`}
              recipe={current.recipe}
            />
            {!sessionPending && <Separator aria-hidden="true" />}
            {sessionPending ? null : signedIn ? (
              <Stack align="center">
                <Button
                  onClick={() =>
                    void navigate({
                      to: '/new',
                      state: { importShareToken: token },
                    })
                  }
                  variant="outline"
                >
                  <LuBookmarkPlus aria-hidden="true" />
                  Zu meinen Rezepten hinzufügen
                </Button>
              </Stack>
            ) : (
              <Text color="fg.muted" fontSize="sm" textAlign="center">
                Du möchtest eigene Rezepte verwalten?{' '}
                <Link asChild color="fg.info" textDecoration="underline">
                  <a href="/">Erstelle ein Konto oder melde dich an.</a>
                </Link>
              </Text>
            )}
          </Stack>
        )}
      </AppPanel>
    </AppShell>
  )
}
