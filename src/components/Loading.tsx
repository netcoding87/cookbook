import { Flex, Spinner, VisuallyHidden } from '@chakra-ui/react'

/**
 * Centered spinner for a page or section that waits for its content. The
 * label names what is loading for assistive technologies.
 */
export function Loading({
  fullPage = false,
  label = 'Wird geladen …',
}: {
  fullPage?: boolean
  label?: string
}) {
  return (
    <Flex
      align="center"
      flex="1"
      justify="center"
      minH={fullPage ? '100dvh' : 0}
      py={fullPage ? 0 : 12}
      role="status"
      w="full"
    >
      <Spinner size="xl" />
      <VisuallyHidden>{label}</VisuallyHidden>
    </Flex>
  )
}
