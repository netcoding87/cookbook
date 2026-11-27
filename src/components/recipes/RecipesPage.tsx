import { useState, useSyncExternalStore } from 'react'
import {
  Box,
  Button,
  Container,
  Field,
  Heading,
  Input,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useLiveQuery } from '@tanstack/react-db'
import type { RecipeScope } from '@/db/collections'

export function RecipesPage({ scope }: { scope: RecipeScope }) {
  const recipesCollection = scope.collection
  const { data: recipes, isLoading, isError } = useLiveQuery(recipesCollection)
  const syncError = useSyncExternalStore(
    scope.subscribeToSync,
    scope.getSyncError,
    () => null,
  )
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function addRecipe(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Bitte einen Rezeptnamen eingeben.')
      return
    }
    setError('')
    setPending(true)
    try {
      await recipesCollection.insert({ id: crypto.randomUUID(), name: trimmed })
        .isPersisted.promise
      setName('')
    } catch (cause) {
      console.error('Rezept konnte nicht angelegt werden:', cause)
      setError('Das Rezept konnte nicht angelegt werden.')
    } finally {
      setPending(false)
    }
  }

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
    <Container maxW="3xl" py={{ base: 6, md: 12 }}>
      <Stack gap={8}>
        <Box>
          <Heading as="h1" size="2xl">
            Cookbook
          </Heading>
          <Text color="fg.muted" mt={2}>
            Deine Rezepte an einem Ort.
          </Text>
        </Box>
        <Box as="form" onSubmit={addRecipe}>
          <Stack
            alignItems="end"
            direction={{ base: 'column', md: 'row' }}
            gap={3}
          >
            <Field.Root invalid={Boolean(error)} required>
              <Field.Label>Rezeptname</Field.Label>
              <Input
                onChange={(event) => setName(event.target.value)}
                value={name}
              />
            </Field.Root>
            <Button
              disabled={pending || isError || Boolean(syncError)}
              type="submit"
            >
              Rezept anlegen
            </Button>
          </Stack>
        </Box>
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
                    <Button
                      aria-label={`${recipe.name} löschen`}
                      onClick={() => void deleteRecipe(recipe.id)}
                      size="sm"
                      variant="outline"
                    >
                      Löschen
                    </Button>
                  </Stack>
                </Box>
              ))}
          </Stack>
        </Box>
      </Stack>
    </Container>
  )
}
