import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AuthenticatedApp } from '@/components/auth/AuthenticatedApp'
import { Loading } from '@/components/auth/Loading'

export const Route = createFileRoute('/_app')({
  component: AppLayout,
  pendingComponent: () => <Loading fullPage />,
  ssr: false,
})

function AppLayout() {
  return (
    <AuthenticatedApp>
      <Outlet />
    </AuthenticatedApp>
  )
}
