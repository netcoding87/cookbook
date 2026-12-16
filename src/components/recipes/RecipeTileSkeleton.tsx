import {
  Box,
  SimpleGrid,
  Skeleton,
  Stack,
  VisuallyHidden,
} from '@chakra-ui/react'

const placeholderCount = 6

/** Placeholder in the shape of a recipe tile in the overview. */
export function RecipeTileSkeleton() {
  return (
    <Box borderWidth="1px" p={4} rounded="md">
      <Stack>
        <Skeleton h="40" rounded="md" w="full" />
        <Skeleton h="5" mt={1} w="70%" />
        <Skeleton h="4" w="40%" />
      </Stack>
    </Box>
  )
}

/**
 * Placeholder grid for the overview's first synchronization. It mirrors the
 * recipe grid's columns but is not a list, so no fake recipes are announced.
 */
export function RecipeTileSkeletonGrid() {
  return (
    <Box role="status">
      <VisuallyHidden>Rezepte werden geladen …</VisuallyHidden>
      <SimpleGrid
        aria-hidden="true"
        columns={{ base: 1, md: 2, xl: 3 }}
        gap={3}
      >
        {Array.from({ length: placeholderCount }, (_, index) => (
          <RecipeTileSkeleton key={index} />
        ))}
      </SimpleGrid>
    </Box>
  )
}
