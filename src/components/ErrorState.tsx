import { EmptyState, Image, Stack } from '@chakra-ui/react'
import type { ReactNode } from 'react'

const illustrations = {
  connection: '/illustrations/connection-error.svg',
  unavailable: '/illustrations/unavailable-recipe.svg',
  unexpected: '/illustrations/unexpected-error.svg',
} as const

export type ErrorStateCategory = keyof typeof illustrations

export function ErrorState({
  action,
  alert = true,
  category,
  description,
  headingAs = 'h2',
  title,
  variant = 'page',
}: {
  action?: ReactNode
  alert?: boolean
  category: ErrorStateCategory
  description: string
  headingAs?: 'h1' | 'h2' | 'h3'
  title: string
  variant?: 'page' | 'section'
}) {
  const compact = variant === 'section'
  return (
    <EmptyState.Root
      px={compact ? 0 : { base: 2, md: 8 }}
      py={compact ? 2 : { base: 8, md: 12 }}
    >
      <EmptyState.Content gap={compact ? 4 : 6} textAlign="center">
        <EmptyState.Indicator>
          <Image
            alt=""
            h={compact ? 28 : { base: 48, md: 64 }}
            maxW="full"
            objectFit="contain"
            src={illustrations[category]}
            w={compact ? 28 : { base: 48, md: 64 }}
          />
        </EmptyState.Indicator>
        <Stack gap={2} role={alert ? 'alert' : undefined}>
          <EmptyState.Title as={headingAs}>{title}</EmptyState.Title>
          <EmptyState.Description>{description}</EmptyState.Description>
        </Stack>
        {action}
      </EmptyState.Content>
    </EmptyState.Root>
  )
}
