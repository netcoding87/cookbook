// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthPage } from './AuthPage'

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    signIn: {
      email: vi.fn(() =>
        Promise.resolve({ error: { code: 'EMAIL_NOT_VERIFIED' } }),
      ),
    },
  },
}))

vi.mock('@/components/ThemeSelect', () => ({ ThemeSelect: () => null }))

afterEach(cleanup)

function renderAuthPage() {
  render(
    <ChakraProvider value={defaultSystem}>
      <AuthPage />
    </ChakraProvider>,
  )
}

describe('AuthPage closing actions', () => {
  it('stacks the sign-in action at full width on all display sizes', () => {
    renderAuthPage()
    expect(
      screen.getByRole('button', { name: 'Anmelden' }).parentElement,
    ).toHaveStyle({ alignItems: 'stretch', flexDirection: 'column-reverse' })
  })

  it('shows the primary sign-in action above resending the verification link', async () => {
    renderAuthPage()
    await userEvent.type(
      screen.getByLabelText(/E-Mail-Adresse/),
      'tester@example.test',
    )
    await userEvent.type(
      screen.getByLabelText(/^Passwort/, { selector: 'input' }),
      'Test-Passwort-123!',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))

    await screen.findByRole('heading', { name: 'E-Mail bestätigen' })
    const resend = screen.getByRole('button', {
      name: 'Bestätigungslink erneut senden',
    })
    const signIn = screen.getByRole('button', { name: 'Zur Anmeldung' })
    expect(resend.parentElement).toBe(signIn.parentElement)
    // Reversed column: the later primary action is shown on top.
    expect(
      resend.compareDocumentPosition(signIn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(signIn.parentElement).toHaveStyle({
      alignItems: 'stretch',
      flexDirection: 'column-reverse',
    })
  })
})
