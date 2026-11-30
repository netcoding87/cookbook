import { createContext, useContext } from 'react'
import type { useAvatar } from '@/components/settings/useAvatar'

export type SignedInState = {
  avatar: ReturnType<typeof useAvatar>
  email: string
  image: string | null | undefined
  name: string
  onAccountDeleted: (notificationSent: boolean) => void
  onPasswordChange: (changed: boolean) => void
  passwordChanged: boolean
  sessionId: string
}

export const SignedInContext = createContext<SignedInState | null>(null)

export function useSignedIn() {
  const context = useContext(SignedInContext)
  if (!context) throw new Error('Signed-in context is unavailable')
  return context
}
