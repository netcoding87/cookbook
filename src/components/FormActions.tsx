import { Box, Stack } from '@chakra-ui/react'
import type { StackProps } from '@chakra-ui/react'
import type { ReactNode } from 'react'

/**
 * Closing actions of a form, section, dialog, or drawer. Pass children in
 * wide-display reading order, secondary actions first and the primary action
 * last: from `md` they are right-aligned in one row with the primary action
 * rightmost; below `md` (or always with `stacked`) they span the full width
 * with the primary action on top. An optional auxiliary action, which changes
 * the content instead of closing it, sits at the start of the row on wide
 * displays and above the stacked actions on narrow displays.
 */
export function FormActions({
  auxiliary,
  children,
  stacked = false,
  ...props
}: {
  auxiliary?: ReactNode
  children: ReactNode
  stacked?: boolean
} & Omit<StackProps, 'children'>) {
  const align = stacked ? 'stretch' : { base: 'stretch', md: 'center' }
  const actions = (
    <Stack
      alignItems={align}
      direction={
        stacked ? 'column-reverse' : { base: 'column-reverse', md: 'row' }
      }
      gap={2}
      justifyContent="flex-end"
      width="full"
      {...(auxiliary ? { flex: { md: stacked ? undefined : '1' } } : props)}
    >
      {children}
    </Stack>
  )
  if (!auxiliary) return actions

  return (
    <Stack
      alignItems={align}
      direction={stacked ? 'column' : { base: 'column', md: 'row' }}
      gap={2}
      width="full"
      {...props}
    >
      <Box display="flex" flexDirection="column" flexShrink={0}>
        {auxiliary}
      </Box>
      {actions}
    </Stack>
  )
}
