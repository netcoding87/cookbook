import { createFileRoute } from '@tanstack/react-router'
import { AuthPage } from '@/components/auth/AuthPage'

export const Route = createFileRoute('/forgot-password')({
  ssr: false,
  component: ForgotPasswordRoute,
})

function ForgotPasswordRoute() {
  return <AuthPage initialRecovery />
}
