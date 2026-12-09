// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { ErrorState } from './ErrorState'
import type { ErrorStateCategory } from './ErrorState'

afterEach(cleanup)

function renderErrorState(props?: {
  action?: React.ReactNode
  alert?: boolean
  category?: ErrorStateCategory
  variant?: 'page' | 'section'
}) {
  return render(
    <ChakraProvider value={defaultSystem}>
      <ErrorState
        category="unexpected"
        description="Beschreibung des Fehlers."
        headingAs="h1"
        title="Etwas ist schiefgelaufen."
        {...props}
      />
    </ChakraProvider>,
  )
}

it('announces the failure with decorative artwork, heading, and description', () => {
  const { container } = renderErrorState()

  const alert = screen.getByRole('alert')
  expect(alert).toHaveTextContent('Etwas ist schiefgelaufen.')
  expect(alert).toHaveTextContent('Beschreibung des Fehlers.')
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Etwas ist schiefgelaufen.',
    }),
  ).toBeVisible()
  expect(container.querySelector('img')).toHaveAttribute('alt', '')
  expect(container.querySelector('img')).toHaveAttribute(
    'src',
    '/illustrations/unexpected-error.svg',
  )
})

it.each([
  ['connection', '/illustrations/connection-error.svg'],
  ['unavailable', '/illustrations/unavailable-recipe.svg'],
  ['unexpected', '/illustrations/unexpected-error.svg'],
] as Array<[ErrorStateCategory, string]>)(
  'uses the local %s illustration',
  (category, illustration) => {
    const { container } = renderErrorState({ category })

    expect(container.querySelector('img')).toHaveAttribute('src', illustration)
  },
)

it('keeps a keyboard-accessible action outside the alert text', async () => {
  const user = userEvent.setup()
  const onRetry = vi.fn()
  renderErrorState({
    action: (
      <button onClick={onRetry} type="button">
        Erneut versuchen
      </button>
    ),
  })

  const action = screen.getByRole('button', { name: 'Erneut versuchen' })
  expect(screen.getByRole('alert')).not.toContainElement(action)
  await user.tab()
  expect(action).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(onRetry).toHaveBeenCalled()
})

it('supports a compact section variant without alert semantics', () => {
  renderErrorState({ alert: false, variant: 'section' })

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText('Etwas ist schiefgelaufen.')).toBeVisible()
})
