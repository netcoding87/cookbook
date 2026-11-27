import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedApp } from '@/components/auth/AuthenticatedApp'

export const Route = createFileRoute('/')({
  component: AuthenticatedApp,
  ssr: false,
})
