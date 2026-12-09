import { Button } from '@chakra-ui/react'
import { Link as RouterLink, useRouter } from '@tanstack/react-router'
import { ErrorState } from './ErrorState'
import type { ErrorComponentProps } from '@tanstack/react-router'

/**
 * Route-level error fallback. The thrown error is intentionally not rendered
 * to avoid leaking sensitive details; it is logged by the router instead.
 */
export function RouterErrorFallback({ reset }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <ErrorState
      action={
        <Button
          onClick={() => {
            reset()
            void router.invalidate()
          }}
        >
          Erneut versuchen
        </Button>
      }
      category="unexpected"
      description="Beim Anzeigen dieser Seite ist ein unerwarteter Fehler aufgetreten. Du kannst es erneut versuchen, ohne die Seite neu zu laden."
      headingAs="h1"
      title="Da ist etwas schiefgelaufen."
    />
  )
}

export function RouterNotFound() {
  return (
    <ErrorState
      action={
        <Button asChild>
          <RouterLink to="/">Zur Startseite</RouterLink>
        </Button>
      }
      category="unavailable"
      description="Die aufgerufene Seite existiert nicht oder ist nicht mehr verfügbar."
      headingAs="h1"
      title="Diese Seite wurde nicht gefunden."
    />
  )
}
