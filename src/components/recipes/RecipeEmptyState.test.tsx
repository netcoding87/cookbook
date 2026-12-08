// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { RecipeEmptyState } from './RecipeEmptyState'

afterEach(cleanup)

it('presents decorative artwork, an accessible heading, description, and action', () => {
  const { container } = render(
    <ChakraProvider value={defaultSystem}>
      <RecipeEmptyState
        action={<button type="button">Anlegen</button>}
        description="Beschreibung"
        headingAs="h1"
        illustration="/illustrations/empty-recipes.svg"
        title="Keine Rezepte"
      />
    </ChakraProvider>,
  )

  expect(
    screen.getByRole('heading', { level: 1, name: 'Keine Rezepte' }),
  ).toBeVisible()
  expect(screen.getByText('Beschreibung')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Anlegen' })).toBeVisible()
  expect(container.querySelector('img')).toHaveAttribute('alt', '')
})
