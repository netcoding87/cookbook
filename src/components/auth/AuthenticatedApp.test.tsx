// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { AuthenticatedApp } from './AuthenticatedApp'
import { Provider } from '@/components/ui/provider'

const authMocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  signInEmail: vi.fn(),
  signInSocial: vi.fn(),
  signUpEmail: vi.fn(),
  signOut: vi.fn(),
  deleteUser: vi.fn(),
  sendVerificationEmail: vi.fn(),
  broadcast: vi.fn(),
  createRecipeScope: vi.fn(() => ({
    dispose: vi.fn().mockResolvedValue(undefined),
  })),
}))

vi.mock('better-auth/client', () => ({
  getGlobalBroadcastChannel: () => ({ post: authMocks.broadcast }),
}))

vi.mock('@/db/collections', () => ({
  createRecipeScope: authMocks.createRecipeScope,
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

let systemIsDark = false
const themeListeners = new Set<(event: MediaQueryListEvent) => void>()

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

beforeEach(() => {
  systemIsDark = false
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' && systemIsDark,
      media: query,
      addListener: (listener: (event: MediaQueryListEvent) => void) => {
        if (query === '(prefers-color-scheme: dark)')
          themeListeners.add(listener)
      },
      removeListener: (listener: (event: MediaQueryListEvent) => void) => {
        themeListeners.delete(listener)
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.classList.remove('light', 'dark')
  themeListeners.clear()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

afterAll(() => {
  vi.unstubAllGlobals()
})

function renderApp() {
  return render(
    <Provider>
      <AuthenticatedApp />
    </Provider>,
  )
}

async function expectSelectedTheme(name: string) {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Darstellung' }),
  )
  const selected = await screen.findByRole('menuitemradio', {
    name,
    checked: true,
  })
  expect(selected).toBeVisible()
  expect(selected.querySelectorAll('svg')).toHaveLength(1)
  await userEvent.keyboard('{Escape}')
}

async function selectTheme(name: string) {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Darstellung' }),
  )
  await userEvent.click(await screen.findByRole('menuitemradio', { name }))
}

describe('AuthenticatedApp', () => {
  it('allows the appearance menu to be operated with the keyboard', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    renderApp()

    const trigger = await screen.findByRole('button', { name: 'Darstellung' })
    await userEvent.tab()
    expect(trigger).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('menu')).toBeVisible()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(localStorage.getItem('theme')).toBe('dark')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('defaults to system and follows changes to the system appearance', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    renderApp()

    await expectSelectedTheme('System')
    await waitFor(() => expect(document.documentElement).toHaveClass('light'))

    systemIsDark = true
    act(() => {
      for (const listener of themeListeners) {
        listener({ matches: true } as MediaQueryListEvent)
      }
    })
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'))
    await expectSelectedTheme('System')
  })

  it('persists the selected appearance across session changes and remounts', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    const app = renderApp()

    await selectTheme('Dunkel')
    expect(localStorage.getItem('theme')).toBe('dark')
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'))

    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      error: null,
    })
    app.rerender(
      <Provider>
        <AuthenticatedApp />
      </Provider>,
    )
    await expectSelectedTheme('Dunkel')

    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    app.rerender(
      <Provider>
        <AuthenticatedApp />
      </Provider>,
    )
    await expectSelectedTheme('Dunkel')

    app.unmount()
    renderApp()
    await expectSelectedTheme('Dunkel')
    await selectTheme('Hell')
    expect(localStorage.getItem('theme')).toBe('light')
    await waitFor(() => expect(document.documentElement).toHaveClass('light'))
  })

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
        session: { id: 'test-session' },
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

    const message = await screen.findByRole('status')
    expect(message).toHaveTextContent(
      'Bitte bestätige deine E-Mail-Adresse, bevor du dich anmeldest. Prüfe dein Postfach und ggf. den Spam-Ordner. Falls du keine Mail erhalten hast, kannst du einen neuen Bestätigungslink anfordern.',
    )
    const illustration = screen
      .getByRole('main')
      .querySelector('svg[viewBox="0 0 891.191 800"]')
    expect(illustration).toHaveAttribute('aria-hidden', 'true')
    const heading = screen.getByRole('heading', { name: 'E-Mail bestätigen' })
    expect(illustration?.compareDocumentPosition(heading)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(screen.getByRole('main')).toContainElement(heading)
    expect(screen.getByLabelText('Darstellung')).toBeVisible()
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
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      error: null,
    })
    authMocks.signOut.mockResolvedValue({ data: {}, error: null })
    renderApp()

    expect(await screen.findByText('Private recipes')).toBeVisible()
    expect(screen.getByText('alex@example.com')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Abmelden' }))

    expect(authMocks.signOut).toHaveBeenCalledOnce()
  })

  it('disposes recipe state while revalidating and creates it for the new session', async () => {
    const user = { email: 'alex@example.com', emailVerified: true }
    authMocks.useSession.mockReturnValue({
      data: { session: { id: 'session-a' }, user },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    const app = renderApp()
    await screen.findByText('Private recipes')
    const firstScope = authMocks.createRecipeScope.mock.results[0].value
    expect(authMocks.createRecipeScope).toHaveBeenLastCalledWith('session-a')

    authMocks.useSession.mockReturnValue({
      data: { session: { id: 'session-a' }, user },
      isPending: false,
      isRefetching: true,
      error: null,
    })
    app.rerender(
      <Provider>
        <AuthenticatedApp />
      </Provider>,
    )
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    expect(firstScope.dispose).toHaveBeenCalledOnce()

    authMocks.useSession.mockReturnValue({
      data: { session: { id: 'session-b' }, user },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    app.rerender(
      <Provider>
        <AuthenticatedApp />
      </Provider>,
    )
    await screen.findByText('Private recipes')
    expect(authMocks.createRecipeScope).toHaveBeenLastCalledWith('session-b')
    expect(authMocks.broadcast).toHaveBeenCalledTimes(2)
    expect(authMocks.broadcast).toHaveBeenLastCalledWith(
      expect.objectContaining({
        event: 'session',
        data: { trigger: 'getSession' },
      }),
    )

    const secondScope = authMocks.createRecipeScope.mock.results[1].value
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      isRefetching: false,
      error: null,
    })
    app.rerender(
      <Provider>
        <AuthenticatedApp />
      </Provider>,
    )
    expect(secondScope.dispose).toHaveBeenCalledOnce()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
  })

  it('hides recipes offline and until the session has been revalidated', async () => {
    let online = true
    vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
    let finishRefetch: () => void = () => {}
    const refetch = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishRefetch = resolve
        }),
    )
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'session-a' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      isRefetching: false,
      error: null,
      refetch,
    })
    renderApp()
    await screen.findByText('Private recipes')

    online = false
    act(() => window.dispatchEvent(new Event('offline')))
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Internetverbindung')

    online = true
    act(() => window.dispatchEvent(new Event('online')))
    expect(refetch).toHaveBeenCalledOnce()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    await act(() => finishRefetch())
    await screen.findByText('Private recipes')
  })

  it('hides recipes while a tab is hidden and until focus revalidation finishes', async () => {
    let visibility: DocumentVisibilityState = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
      () => visibility,
    )
    let finishRefetch: () => void = () => {}
    const refetch = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishRefetch = resolve
        }),
    )
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'session-a' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      isRefetching: false,
      error: null,
      refetch,
    })
    renderApp()
    await screen.findByText('Private recipes')

    visibility = 'hidden'
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    expect(refetch).not.toHaveBeenCalled()

    visibility = 'visible'
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(refetch).toHaveBeenCalledOnce()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    await act(() => finishRefetch())
    await screen.findByText('Private recipes')
  })
  it('requires explicit confirmation before requesting account deletion', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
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

  it('does not render stale recipes when session revalidation fails', () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'session-a' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      isRefetching: false,
      error: { message: 'unavailable' },
    })
    renderApp()

    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Die Sitzung konnte nicht geladen werden',
    )
  })
})
