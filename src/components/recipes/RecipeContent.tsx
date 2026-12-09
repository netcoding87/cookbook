import { useState } from 'react'
import { Badge, Box, Grid, Heading, Image, Stack, Text } from '@chakra-ui/react'
import { LuImage, LuImageOff, LuStar } from 'react-icons/lu'
import type { Recipe } from '@/lib/recipe'
import {
  difficultyColorPalettes,
  difficultyLabels,
  recipeCategories,
  recipeUnits,
} from '@/lib/recipe-options'
import { sanitizeRecipePreparation } from '@/lib/recipe-preparation'

export function RecipeContent({
  recipe,
  imageSrc,
  headingAs = 'h2',
}: {
  recipe: Recipe
  imageSrc: string
  headingAs?: 'h1' | 'h2'
}) {
  const [failedImage, setFailedImage] = useState('')
  const category = recipeCategories.find((item) => item.id === recipe.category)
  const rating = recipe.rating
  const preparation = recipe.preparations
    ? sanitizeRecipePreparation(recipe.preparations)
    : ''

  return (
    <>
      <Grid
        columnGap={6}
        data-print-grid
        rowGap={{ base: 6, md: 10 }}
        templateAreas={{
          base: '"title" "image" "details"',
          md: '"title image" "details image"',
        }}
        templateColumns={{
          base: 'minmax(0, 1fr)',
          md: 'minmax(0, 1fr) minmax(0, 1fr)',
        }}
        templateRows={{ md: 'auto 1fr' }}
      >
        <Stack gap={1} gridArea="title">
          <Heading as={headingAs} size="xl">
            {recipe.name}
          </Heading>
          {recipe.subtitle && <Text color="fg.muted">{recipe.subtitle}</Text>}
          {category && (
            <Text data-print-hide maxW="full" overflowWrap="anywhere">
              {category.name}
            </Text>
          )}
          {recipe.tags?.length ? (
            <Stack align="center" direction="row" flexWrap="wrap" gap={2}>
              {recipe.tags.map((tag, index) => (
                <Badge
                  key={index}
                  data-print-badge
                  maxW="full"
                  overflowWrap="anywhere"
                  variant="subtle"
                  whiteSpace="normal"
                >
                  {tag}
                </Badge>
              ))}
            </Stack>
          ) : null}
        </Stack>
        <Stack
          alignSelf="start"
          data-print-figure
          gap={4}
          gridArea="image"
          minW={0}
        >
          {(rating != null || recipe.difficulty) && (
            <Stack align="center" direction="row" gap={2}>
              {rating != null && (
                <Stack
                  aria-label={`Bewertung: ${rating} von 5 Sternen`}
                  color="yellow.500"
                  data-print-rating
                  direction="row"
                  gap={0}
                  role="img"
                >
                  {Array.from({ length: 5 }, (_, index) => (
                    <LuStar
                      aria-hidden="true"
                      fill={index < rating ? 'currentColor' : 'none'}
                      key={index}
                      size={20}
                    />
                  ))}
                </Stack>
              )}
              {recipe.difficulty && (
                <Badge
                  colorPalette={difficultyColorPalettes[recipe.difficulty]}
                  data-print-badge
                  data-print-difficulty={recipe.difficulty}
                  flexShrink={0}
                  ms="auto"
                  variant="subtle"
                >
                  {difficultyLabels[recipe.difficulty]}
                </Badge>
              )}
            </Stack>
          )}
          {recipe.hasImage ? (
            failedImage === imageSrc ? (
              <Box
                alignItems="center"
                aria-label={`${recipe.name}: Bild konnte nicht geladen werden`}
                aspectRatio="3 / 2"
                bg="bg.subtle"
                color="fg.muted"
                data-print-hide
                display="flex"
                flexDirection="column"
                gap={2}
                justifyContent="center"
                role="img"
                rounded="md"
                w="full"
              >
                <LuImageOff aria-hidden="true" size={40} />
                <Text fontSize="sm">
                  Das Rezeptbild konnte nicht geladen werden.
                </Text>
              </Box>
            ) : (
              <Image
                alt={recipe.name}
                data-print-image
                onError={() => setFailedImage(imageSrc)}
                rounded="md"
                src={imageSrc}
                w="full"
              />
            )
          ) : (
            <Box
              alignItems="center"
              aria-label={`${recipe.name}: kein Bild`}
              aspectRatio="3 / 2"
              bg="bg.subtle"
              color="fg.muted"
              data-print-hide
              display="flex"
              justifyContent="center"
              role="img"
              rounded="md"
              w="full"
            >
              <LuImage aria-hidden="true" size={40} />
            </Box>
          )}
        </Stack>
        <Stack gap={6} gridArea="details">
          {(recipe.preparationTime ||
            recipe.cookingTime ||
            recipe.restTime) && (
            <Stack gap={1}>
              {recipe.preparationTime && (
                <Text>Vorbereitungszeit: {recipe.preparationTime}</Text>
              )}
              {recipe.cookingTime && (
                <Text>Back- / Kochzeit: {recipe.cookingTime}</Text>
              )}
              {recipe.restTime && <Text>Ruhezeit: {recipe.restTime}</Text>}
            </Stack>
          )}
          {recipe.ingredients?.length || recipe.servings ? (
            <Box>
              <Heading as="h3" mb={2} size="md">
                Zutaten
                {recipe.servings && (
                  <>
                    {' '}
                    <Text as="span" color="fg.muted" fontWeight="normal">
                      ({recipe.servings})
                    </Text>
                  </>
                )}
              </Heading>
              {recipe.ingredients?.length ? (
                <Stack as="ul" gap={1} listStyleType="none">
                  {recipe.ingredients.map((ingredient, index) => (
                    <Text as="li" key={index}>
                      {[
                        ingredient.amount,
                        recipeUnits.find((unit) => unit.id === ingredient.unit)
                          ?.name,
                        ingredient.name,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    </Text>
                  ))}
                </Stack>
              ) : null}
            </Box>
          ) : null}
        </Stack>
      </Grid>
      {preparation && (
        <Box>
          <Heading as="h3" mb={2} size="md">
            Zubereitung
          </Heading>
          <Box
            css={{
              '& ol': {
                listStyleType: 'decimal',
                paddingInlineStart: '1.5em',
              },
              '& ul': {
                listStyleType: 'disc',
                paddingInlineStart: '1.5em',
              },
            }}
            dangerouslySetInnerHTML={{ __html: preparation }}
          />
        </Box>
      )}
      {recipe.source && <Text>Quelle: {recipe.source}</Text>}
    </>
  )
}
