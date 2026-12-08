import {
  Box,
  Container,
  Flex,
  Grid,
  Heading,
  Link,
  Stack,
} from '@chakra-ui/react'
import { Link as RouterLink } from '@tanstack/react-router'
import { ThemeSelect } from '@/components/ThemeSelect'

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Stack
      bg="taupe.100"
      data-print-shell
      gap={0}
      minH="100dvh"
      _dark={{ bg: 'taupe.900' }}
    >
      {children}
    </Stack>
  )
}

export function AppHeader({
  title,
  accountMenu,
  homeLink = false,
  status,
}: {
  title?: string
  accountMenu?: React.ReactNode
  homeLink?: boolean
  status?: React.ReactNode
}) {
  const brand = (
    <>
      <img alt="" height="32" src="/cookbook.svg" width="32" />
      Cookbook
    </>
  )

  return (
    <Box bg="taupe.800" data-print-hide pb={{ base: 24, md: 32 }}>
      <Box bg="taupe.800">
        <Container maxW="7xl" px={{ base: 0, sm: 6, lg: 8 }}>
          <Grid
            alignItems="center"
            borderBottomColor="whiteAlpha.100"
            borderBottomWidth="1px"
            columnGap={6}
            h={16}
            px={{ base: 4, sm: 0 }}
            templateColumns="minmax(0, 1fr) auto"
          >
            {homeLink ? (
              <Link
                _hover={{ textDecoration: 'none' }}
                asChild
                color="white"
                fontFamily="'Gloria Hallelujah', cursive"
                fontSize="lg"
                fontWeight="bold"
                gap={3}
                textDecoration="none"
              >
                <RouterLink to="/">{brand}</RouterLink>
              </Link>
            ) : (
              <Flex
                align="center"
                color="white"
                fontFamily="'Gloria Hallelujah', cursive"
                fontSize="lg"
                fontWeight="bold"
                gap={3}
              >
                {brand}
              </Flex>
            )}
            <Flex align="center" gap={2}>
              <ThemeSelect />
              {accountMenu}
            </Flex>
          </Grid>
        </Container>
        {status}
      </Box>
      {title ? (
        <Box as="header" py={{ base: 6, md: 10 }}>
          <Container maxW="7xl" px={{ base: 4, sm: 6, lg: 8 }}>
            <Heading as="h1" color="white" size="2xl">
              {title}
            </Heading>
          </Container>
        </Box>
      ) : (
        <Box pt={{ base: 6, md: 10 }} />
      )}
    </Box>
  )
}

export function AppPanel({ children }: { children: React.ReactNode }) {
  return (
    <Box
      as="main"
      data-print-main
      mt={{ base: -24, md: -32 }}
      position="relative"
    >
      <Container
        data-print-container
        maxW="7xl"
        pb={12}
        px={{ base: 4, sm: 6, lg: 8 }}
      >
        <Box
          bg="bg.panel"
          data-print-panel
          px={{ base: 5, sm: 6 }}
          py={6}
          rounded="lg"
          shadow="sm"
        >
          {children}
        </Box>
      </Container>
    </Box>
  )
}
