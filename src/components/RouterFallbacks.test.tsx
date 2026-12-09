// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { RouterErrorFallback, RouterNotFound } from './RouterFallbacks'

const routerMocks = vi.hoisted(() => ({
  invalidate: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ invalidate: routerMocks.invalidate }),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('offers a targeted retry without exposing error details', async () => {
  const user = userEvent.setup()
  const reset = vi.fn()
  render(
    <ChakraProvider value={defaultSystem}>
      <RouterErrorFallback
        error={new Error('secret-token-123')}
        reset={reset}
      />
    </ChakraProvider>,
  )

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Da ist etwas schiefgelaufen.',
  )
  expect(screen.queryByText(/secret-token-123/)).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))

  expect(reset).toHaveBeenCalled()
  expect(routerMocks.invalidate).toHaveBeenCalled()
})

it('presents unknown routes with a navigation action', () => {
  render(
    <ChakraProvider value={defaultSystem}>
      <RouterNotFound />
    </ChakraProvider>,
  )

  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Diese Seite wurde nicht gefunden.',
    }),
  ).toBeVisible()
  expect(screen.getByRole('link', { name: 'Zur Startseite' })).toHaveAttribute(
    'href',
    '/',
  )
})
