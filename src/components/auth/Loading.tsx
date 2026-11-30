import { Flex, Spinner, VisuallyHidden } from '@chakra-ui/react'

export function Loading({ fullPage = false }: { fullPage?: boolean }) {
  return (
    <Flex
      align="center"
      flex="1"
      justify="center"
      minH={fullPage ? '100dvh' : 0}
      role="status"
    >
      <Spinner size="xl" />
      <VisuallyHidden>Wird geladen …</VisuallyHidden>
    </Flex>
  )
}
