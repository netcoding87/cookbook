import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { Loading } from '@/components/auth/Loading'

export const Route = createFileRoute('/_app/settings')({
  component: SettingsPage,
  pendingComponent: Loading,
})
