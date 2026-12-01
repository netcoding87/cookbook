import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ResetPasswordPage } from '@/components/auth/ResetPasswordPage'

export const Route = createFileRoute('/reset-password')({
  ssr: false,
  headers: () => ({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  }),
  component: ResetPasswordRoute,
})

function ResetPasswordRoute() {
  const [token] = useState(() =>
    new URLSearchParams(window.location.search).get('token'),
  )
  useEffect(() => {
    window.history.replaceState(window.history.state, '', '/reset-password')
  }, [])
  return <ResetPasswordPage token={token} />
}
