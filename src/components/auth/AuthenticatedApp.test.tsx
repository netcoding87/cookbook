// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthenticatedApp } from './AuthenticatedApp'

const authMocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  signInEmail: vi.fn(),
  signInSocial: vi.fn(),
  signUpEmail: vi.fn(),
  signOut: vi.fn(),
  deleteUser: vi.fn(),
  sendVerificationEmail: vi.fn(),
}))

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: authMocks.useSession,
    signIn: {
      email: authMocks.signInEmail,
      social: authMocks.signInSocial,
    },
    signUp: { email: authMocks.signUpEmail },
    signOut: authMocks.signOut,
    deleteUser: authMocks.deleteUser,
    sendVerificationEmail: authMocks.sendVerificationEmail,
  },
}))

vi.mock('@/components/recipes/RecipesPage', () => ({
  RecipesPage: () => <div>Private recipes</div>,
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function renderApp() {
  return render(
    <ChakraProvider value={defaultSystem}>
      <AuthenticatedApp />
    </ChakraProvider>,
  )
}

describe('AuthenticatedApp', () => {
  it('does not render recipes without a verified session', () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })

    renderApp()

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
  })

  it('does not render recipes for a session with an unverified email', () => {
    authMocks.useSession.mockReturnValue({
      data: {
        user: { email: 'alex@example.com', emailVerified: false },
      },
      isPending: false,
      error: null,
    })

    renderApp()

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
  })

  it('shows the email verification state after registration', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.signUpEmail.mockResolvedValue({ data: {}, error: null })
    renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    await userEvent.type(screen.getByLabelText('Name'), 'Alex')
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'Password123')
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'alex@example.com',
    )
    expect(authMocks.signUpEmail).toHaveBeenCalledWith({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'Password123',
    })
  })

  it('submits email sign-in credentials', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.signInEmail.mockResolvedValue({ data: {}, error: null })
    renderApp()

    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'password123')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(authMocks.signInEmail).toHaveBeenCalledWith({
      email: 'alex@example.com',
      password: 'password123',
      callbackURL: '/',
    })
  })

  it('starts social sign-in with the selected provider', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.signInSocial.mockResolvedValue({ data: {}, error: null })
    renderApp()

    for (const provider of ['Google', 'Microsoft', 'Apple']) {
      expect(
        screen
          .getByRole('button', { name: `Mit ${provider} fortfahren` })
          .querySelector('svg[aria-hidden="true"]'),
      ).toBeInTheDocument()
    }

    await userEvent.click(
      screen.getByRole('button', { name: 'Mit Microsoft fortfahren' }),
    )

    expect(authMocks.signInSocial).toHaveBeenCalledWith({
      provider: 'microsoft',
      callbackURL: '/',
    })
  })

  it('shows authentication failures to the user', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.signInEmail.mockResolvedValue({
      data: null,
      error: {
        code: 'INVALID_EMAIL_OR_PASSWORD',
        message: 'Invalid email or password',
      },
    })
    renderApp()

    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'E-Mail-Adresse oder Passwort ist falsch.',
    )
  })

  it('validates password requirements as the user types and prevents invalid registration', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    const password = screen.getByLabelText('Passwort')
    expect(password).toHaveAttribute(
      'aria-describedby',
      'password-requirements',
    )
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Noch offen',
    )
    expect(screen.getByText('Mindestens ein Großbuchstabe')).toHaveTextContent(
      'Noch offen',
    )
    expect(screen.queryByText('Passwortanforderungen:')).not.toBeInTheDocument()
    expect(screen.queryByText(/Höchstens 128 Zeichen/)).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Name'), 'Alex')
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(password, 'password')
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Erfüllt',
    )
    expect(screen.getByText('Mindestens ein Kleinbuchstabe')).toHaveTextContent(
      'Erfüllt',
    )
    expect(screen.getByText('Mindestens eine Zahl')).toHaveTextContent(
      'Noch offen',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
    expect(authMocks.signUpEmail).not.toHaveBeenCalled()

    await userEvent.type(password, 'A1')
    expect(screen.getByText('Mindestens ein Großbuchstabe')).toHaveTextContent(
      'Erfüllt',
    )
    expect(screen.getByText('Mindestens eine Zahl')).toHaveTextContent(
      'Erfüllt',
    )
    await userEvent.clear(password)
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Noch offen',
    )
  })

  it('toggles password visibility in both modes and keeps the mode switch as an inline action', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    renderApp()
    const password = screen.getByLabelText('Passwort')
    expect(password).toHaveAttribute('type', 'password')
    password.focus()
    await userEvent.tab()
    expect(
      screen.getByRole('button', { name: 'Passwort anzeigen' }),
    ).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(password).toHaveAttribute('type', 'text')
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort verbergen' }),
    )
    expect(password).toHaveAttribute('type', 'password')

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    expect(
      screen.getByText('Schon registriert?', { exact: false }),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort anzeigen' }),
    )
    expect(screen.getByLabelText('Passwort')).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    expect(screen.getByLabelText('Passwort')).toHaveAttribute(
      'type',
      'password',
    )
  })

  it('explains the length limit only when an overlong password is submitted', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    await userEvent.type(screen.getByLabelText('Name'), 'Alex')
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.click(screen.getByLabelText('Passwort'))
    await userEvent.paste(`A1${'a'.repeat(127)}`)
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort darf höchstens 128 Zeichen lang sein.',
    )
    expect(authMocks.signUpEmail).not.toHaveBeenCalled()
  })

  it('translates a server-side password policy error', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.signUpEmail.mockResolvedValue({
      data: null,
      error: {
        code: 'PASSWORD_REQUIREMENTS_NOT_MET',
        message: 'Password does not meet the requirements',
      },
    })
    renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    await userEvent.type(screen.getByLabelText('Name'), 'Alex')
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'Password123')
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
  })

  it('lets an unverified user resend the verification email and shows delivery errors', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.signInEmail.mockResolvedValue({
      data: null,
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' },
    })
    authMocks.sendVerificationEmail.mockResolvedValue({
      data: null,
      error: { message: 'Internal Server Error' },
    })
    renderApp()

    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'password123')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Bestätigungslink erneut senden',
      }),
    )

    expect(authMocks.sendVerificationEmail).toHaveBeenCalledWith({
      email: 'alex@example.com',
      callbackURL: '/',
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Bestätigungslink konnte nicht gesendet werden.',
    )

    authMocks.sendVerificationEmail.mockResolvedValue({
      data: { status: true },
      error: null,
    })
    await userEvent.click(
      screen.getByRole('button', { name: 'Bestätigungslink erneut senden' }),
    )
    expect(
      await screen.findByText(/wurde ein Bestätigungslink gesendet/),
    ).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders recipes only for a verified session and supports sign-out', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      error: null,
    })
    authMocks.signOut.mockResolvedValue({ data: {}, error: null })
    renderApp()

    expect(screen.getByText('Private recipes')).toBeVisible()
    expect(screen.getByText('alex@example.com')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Abmelden' }))

    expect(authMocks.signOut).toHaveBeenCalledOnce()
  })

  it('requires explicit confirmation before requesting account deletion', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      error: null,
    })
    authMocks.deleteUser.mockResolvedValue({
      data: { success: true, message: 'Verification email sent' },
      error: null,
    })
    renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Konto löschen' }))
    expect(authMocks.deleteUser).not.toHaveBeenCalled()
    expect(screen.getByText(/alle deine Rezepte dauerhaft/)).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: 'Löschung bestätigen' }),
    )

    expect(authMocks.deleteUser).toHaveBeenCalledWith({ callbackURL: '/' })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Bestätigungslink wurde an alex@example.com gesendet',
    )
  })
})
