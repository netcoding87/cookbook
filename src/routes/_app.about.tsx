import { createFileRoute } from '@tanstack/react-router'
import { AboutPage } from '@/components/about/AboutPage'
import { Loading } from '@/components/auth/Loading'

export const Route = createFileRoute('/_app/about')({
  component: AboutPage,
  pendingComponent: Loading,
})
