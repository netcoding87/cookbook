// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { RecipesPage } from '@/components/recipes/RecipesPage'
import { createTestRecipeScope } from './recipes'
import { renderPage } from './render'

afterEach(cleanup)

const soup = { id: 'a0ad6b0a-a003-40b5-b9a2-65a832f0be82', name: 'Suppe' }
const cake = { id: 'b0ad6b0a-a003-40b5-b9a2-65a832f0be82', name: 'Kuchen' }

it('shows the in-memory recipes through the live query', async () => {
  const { scope } = createTestRecipeScope({ recipes: [soup] })

  await renderPage(
    <RecipesPage onSearchChange={() => {}} scope={scope} search={{}} />,
  )

  expect(await screen.findByRole('link', { name: /Suppe/ })).toBeVisible()
})

it('persists changes through the recipe API and delivers them like the stream', async () => {
  const { requests, scope, serverRecipes, stream } = createTestRecipeScope({
    recipes: [soup],
  })
  await renderPage(
    <RecipesPage onSearchChange={() => {}} scope={scope} search={{}} />,
  )
  await screen.findByRole('link', { name: /Suppe/ })

  await scope.createRecipe(cake, { action: 'keep' })
  stream.remove(soup.id)

  expect(await screen.findByRole('link', { name: /Kuchen/ })).toBeVisible()
  expect(screen.queryByRole('link', { name: /Suppe/ })).not.toBeInTheDocument()
  expect(requests).toEqual([
    {
      method: 'POST',
      recipe: expect.objectContaining({ id: cake.id, revision: 1 }),
    },
  ])
  expect(serverRecipes().map((recipe) => recipe.name)).toEqual(['Kuchen'])
})
