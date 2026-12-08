import { EmptyState, Image, Stack } from '@chakra-ui/react'
import type { ReactNode } from 'react'

export function RecipeEmptyState({
  action,
  description,
  headingAs = 'h2',
  illustration,
  title,
}: {
  action?: ReactNode
  description: string
  headingAs?: 'h1' | 'h2'
  illustration: string
  title: string
}) {
  return (
    <EmptyState.Root px={{ base: 2, md: 8 }} py={{ base: 8, md: 12 }}>
      <EmptyState.Content gap={6} textAlign="center">
        <EmptyState.Indicator>
          <Image
            alt=""
            h={{ base: 48, md: 64 }}
            maxW="full"
            objectFit="contain"
            src={illustration}
            w={{ base: 48, md: 64 }}
          />
        </EmptyState.Indicator>
        <Stack gap={2}>
          <EmptyState.Title as={headingAs}>{title}</EmptyState.Title>
          <EmptyState.Description>{description}</EmptyState.Description>
        </Stack>
        {action}
      </EmptyState.Content>
    </EmptyState.Root>
  )
}
