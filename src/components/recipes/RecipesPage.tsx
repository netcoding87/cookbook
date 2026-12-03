import { useContext, useState, useSyncExternalStore } from 'react'
import { Box, Button, Container, Heading, Stack, Text } from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import { Link as RouterLink } from '@tanstack/react-router'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeScope } from '@/db/collections'

export function RecipesPage({ scope }: { scope: RecipeScope }) {
  const recipesCollection = scope.collection
  const { data: recipes, isLoading, isError } = useLiveQuery(recipesCollection)
  const syncError = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncError,
    () => null,
  )
  const feedback = useContext(RecipeFeedbackContext)
  if (!feedback) throw new Error('Recipe feedback context is unavailable')
  const [error, setError] = useState('')

  async function deleteRecipe(id: string) {
    setError('')
    try {
      await recipesCollection.delete(id).isPersisted.promise
    } catch (cause) {
      console.error('Rezept konnte nicht gelöscht werden:', cause)
      setError('Das Rezept konnte nicht gelöscht werden.')
    }
  }

  return (
    <Container maxW="full" px={0}>
      <Stack gap={8}>
        <Text color="fg.muted">Deine Rezepte an einem Ort.</Text>
        <Button
          alignSelf="start"
          asChild
          disabled={isLoading || isError || Boolean(syncError)}
        >
          <RouterLink
            onClick={() => {
              feedback.setMessage('')
              setError('')
            }}
            to="/new"
          >
            Rezept anlegen
          </RouterLink>
        </Button>
        {feedback.message && <Text role="status">{feedback.message}</Text>}
        {error && (
          <Text color="fg.error" role="alert">
            {error}
          </Text>
        )}
        <Box as="section">
          <Heading as="h2" mb={4} size="lg">
            Rezepte
          </Heading>
          {isLoading && !syncError && <Text>Rezepte werden geladen …</Text>}
          {(isError || syncError) && (
            <Text color="fg.error" role="alert">
              {syncError ?? 'Rezepte konnten nicht geladen werden.'}
            </Text>
          )}
          {!isLoading && !isError && !syncError && recipes.length === 0 && (
            <Text>Noch keine Rezepte vorhanden.</Text>
          )}
          <Stack as="ul" gap={3} listStyleType="none">
            {!isError &&
              !syncError &&
              recipes.map((recipe) => (
                <Box
                  as="li"
                  borderWidth="1px"
                  key={recipe.id}
                  p={4}
                  rounded="md"
                >
                  <Stack
                    alignItems={{ base: 'start', md: 'center' }}
                    direction={{ base: 'column', md: 'row' }}
                    justifyContent="space-between"
                  >
                    <Text overflowWrap="anywhere">{recipe.name}</Text>
                    <Stack direction="row">
                      <Button asChild size="sm" variant="outline">
                        <RouterLink
                          onClick={() => {
                            feedback.setMessage('')
                            setError('')
                          }}
                          params={{ id: recipe.id }}
                          to="/$id/edit"
                        >
                          Bearbeiten
                        </RouterLink>
                      </Button>
                      <Button
                        aria-label={`${recipe.name} löschen`}
                        onClick={() => void deleteRecipe(recipe.id)}
                        size="sm"
                        variant="outline"
                      >
                        Löschen
                      </Button>
                    </Stack>
                  </Stack>
                </Box>
              ))}
          </Stack>
        </Box>
      </Stack>
    </Container>
  )
}
