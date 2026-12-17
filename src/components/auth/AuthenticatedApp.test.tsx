// @vitest-environment jsdom
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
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
import { ResetPasswordPage } from './ResetPasswordPage'
import { SignedInRecipes } from './SignedInRecipes'
import type { AnchorHTMLAttributes } from 'react'
import { Provider } from '@/components/ui/provider'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { AboutPage } from '@/components/about/AboutPage'

const routerMocks = vi.hoisted(() => ({ pathname: '/' }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props} />
  ),
  getRouteApi: () => ({
    useNavigate: () => vi.fn(),
    useSearch: () => ({}),
  }),
  useLocation: () => ({ pathname: routerMocks.pathname }),
}))

const authMocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
  signOut: vi.fn(),
  sendVerificationEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  broadcast: vi.fn(),
  passwordSettingsProps: vi.fn(),
  avatarSettingsProps: vi.fn(),
  userAvatarProps: vi.fn(),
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
    },
    signUp: { email: authMocks.signUpEmail },
    signOut: authMocks.signOut,
    sendVerificationEmail: authMocks.sendVerificationEmail,
    requestPasswordReset: authMocks.requestPasswordReset,
    resetPassword: authMocks.resetPassword,
  },
}))

vi.mock('@/components/recipes/RecipesPage', async () => {
  const { useContext, useReducer } = await import('react')
  const { UnsavedChangesContext } = await import('./UnsavedChangesContext')
  const { useRecipeOverviewSearchMemory } =
    await import('@/components/recipes/RecipeOverviewSearchContext')
  return {
    RecipesPage: () => {
      const setUnsaved = useContext(UnsavedChangesContext)
      const overviewSearch = useRecipeOverviewSearchMemory()
      const [, refresh] = useReducer((count: number) => count + 1, 0)
      return (
        <>
          <div>Private recipes</div>
          <button onClick={() => setUnsaved(true)}>Mark draft changed</button>
          <button
            onClick={() => {
              overviewSearch.current = { tag: ['vegan'] }
              refresh()
            }}
          >
            Remember overview filters
          </button>
          <output aria-label="Remembered overview filters">
            {JSON.stringify(overviewSearch.current)}
          </output>
        </>
      )
    },
  }
})

vi.mock('@/components/settings/useAvatar', () => ({
  useAvatar: () => ({
    url: null,
    loading: false,
    save: vi.fn(),
    remove: vi.fn(),
  }),
}))

vi.mock('@/components/settings/AvatarSettings', () => ({
  AvatarSettings: (props: { email: string }) => {
    authMocks.avatarSettingsProps(props)
    return <div>Avatar settings</div>
  },
}))

vi.mock('@/components/settings/PasswordSettings', () => ({
  PasswordSettings: (props: {
    onPasswordChange: (changed: boolean) => void
    passwordChanged: boolean
  }) => {
    authMocks.passwordSettingsProps(props)
    return (
      <div>
        {props.passwordChanged ? 'Password changed' : 'Password settings'}
      </div>
    )
  },
}))

vi.mock('@/components/settings/UserAvatar', () => ({
  UserAvatar: (props: { email: string }) => {
    authMocks.userAvatarProps(props)
    return <span>Avatar</span>
  },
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

type TestPage = 'about' | 'edit' | 'new' | 'recipes' | 'settings'

function TestApp({ page = 'recipes' }: { page?: TestPage }) {
  routerMocks.pathname =
    page === 'about'
      ? '/about'
      : page === 'settings'
        ? '/settings'
        : page === 'new'
          ? '/new'
          : page === 'edit'
            ? '/recipe-id/edit'
            : '/'
  return (
    <AuthenticatedApp>
      {page === 'settings' ? <SettingsPage /> : <SignedInRecipes />}
    </AuthenticatedApp>
  )
}

function renderApp(page: TestPage = 'recipes') {
  return render(
    <Provider>
      <TestApp page={page} />
    </Provider>,
  )
}

function stubAboutAssets(
  changelog: unknown,
  sbom: unknown = { bomFormat: 'CycloneDX', components: [] },
  sbomAvailable = true,
) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = input.toString()
    const body =
      url === '/about/version.json'
        ? {
            buildDate: '2026-12-08',
            commit: 'abcdef0',
            version: '2026-12-08 (abcdef0)',
          }
        : url === '/about/changelog.json'
          ? changelog
          : url === '/api/about'
            ? { recognitionModel: null }
            : sbom

    return Promise.resolve(
      Response.json(body, {
        status: url === '/about/sbom.json' && !sbomAvailable ? 503 : 200,
      }),
    )
  })
}

function renderAboutPage() {
  return render(
    <Provider>
      <AboutPage />
    </Provider>,
  )
}

function makeChangelogEntries(start: number, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const number = start + index
    return {
      sha: `change-${number}`,
      subject: `feat: change ${number}`,
      type: 'feat' as const,
    }
  })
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

    const user = userEvent.setup()
    const trigger = await screen.findByRole('button', { name: 'Darstellung' })
    await user.tab()
    expect(trigger).toHaveFocus()
    await user.keyboard('{Enter}')
    const menu = await screen.findByRole('menu')
    expect(menu).toBeVisible()
    await waitFor(() => expect(menu).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    const darkOption = await screen.findByRole('menuitemradio', {
      name: 'Dunkel',
    })
    await waitFor(() =>
      expect(menu).toHaveAttribute('aria-activedescendant', darkOption.id),
    )
    await user.keyboard('{Enter}')
    await waitFor(() => expect(localStorage.getItem('theme')).toBe('dark'))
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
        <TestApp />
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
        <TestApp />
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

  it('does not expose recipes while the initial session is unresolved', () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: true,
      isRefetching: true,
      error: null,
    })

    renderApp()

    expect(screen.getByRole('status')).toHaveTextContent('Wird geladen')
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Anmelden' })).toBeNull()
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
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'Password123')
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    const message = await screen.findByRole('status')
    expect(message).toHaveTextContent(
      'Du erhältst eine E-Mail mit einem Bestätigungslink. Öffne den Link, um dein Konto vor der Anmeldung freizuschalten. Prüfe dein Postfach und ggf. den Spam-Ordner. Falls du keine Mail erhalten hast, kannst du einen neuen Bestätigungslink anfordern.',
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
      name: 'alex@example.com',
      email: 'alex@example.com',
      password: 'Password123',
    })
  })

  it('preserves the registration notice through a session refresh until returning to sign-in', async () => {
    const sessionState = {
      data: null,
      isPending: false,
      isRefetching: false,
      error: null,
    }
    authMocks.useSession.mockReturnValue(sessionState)
    authMocks.signUpEmail.mockResolvedValue({ data: {}, error: null })
    const app = renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'Password123')
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    expect(
      await screen.findByRole('heading', { name: 'E-Mail bestätigen' }),
    ).toBeVisible()

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      isPending: true,
      isRefetching: true,
    })
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Wird geladen')

    authMocks.useSession.mockReturnValue(sessionState)
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    expect(
      screen.getByRole('heading', { name: 'E-Mail bestätigen' }),
    ).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Zur Anmeldung' }))
    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()
  })

  it('preserves the verification notice during visibility checks and session errors', async () => {
    let finishRefetch: () => void = () => {}
    const refetch = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishRefetch = resolve
        }),
    )
    const sessionState = {
      data: null,
      isPending: false,
      isRefetching: false,
      error: null,
      refetch,
    }
    authMocks.useSession.mockReturnValue(sessionState)
    authMocks.signInEmail.mockResolvedValue({
      data: null,
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' },
    })
    const app = renderApp()

    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'Password123')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    const heading = await screen.findByRole('heading', {
      name: 'E-Mail bestätigen',
    })
    const authContainer = heading.closest('[aria-hidden]')
    expect(authContainer).not.toBeNull()

    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(refetch).toHaveBeenCalledOnce()
    expect(screen.getByRole('status')).toHaveTextContent('Wird geladen')
    expect(heading).not.toBeVisible()
    expect(authContainer).toHaveAttribute('inert')
    expect(screen.queryByRole('button', { name: 'Zur Anmeldung' })).toBeNull()
    expect(screen.queryByText('Private recipes')).not.toBeInTheDocument()

    await act(() => finishRefetch())
    expect(heading).toBeVisible()
    expect(authContainer).not.toHaveAttribute('inert')

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      error: new Error('Session unavailable'),
    })
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Die Sitzung konnte nicht geladen werden',
    )
    expect(heading).not.toBeVisible()
    expect(authContainer).toHaveAttribute('inert')

    authMocks.useSession.mockReturnValue(sessionState)
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    expect(heading).toBeVisible()
    expect(authContainer).not.toHaveAttribute('inert')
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

  it('requests a password reset with neutral feedback and handles request failures', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    authMocks.requestPasswordReset
      .mockResolvedValueOnce({ error: { code: 'SERVER_ERROR' } })
      .mockResolvedValueOnce({ data: {}, error: null })
    renderApp()

    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort vergessen?' }),
    )
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Link anfordern' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Anfrage konnte nicht verarbeitet werden.',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Link anfordern' }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Falls ein Konto für diese E-Mail-Adresse besteht',
    )
    expect(authMocks.requestPasswordReset).toHaveBeenLastCalledWith({
      email: 'alex@example.com',
      redirectTo: '/reset-password',
    })
    await userEvent.click(screen.getByRole('button', { name: 'Zur Anmeldung' }))
    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  })

  it('validates and submits a new password from a reset link', async () => {
    authMocks.resetPassword.mockResolvedValue({ data: {}, error: null })
    render(
      <Provider>
        <ResetPasswordPage token="reset-token" />
      </Provider>,
    )
    await userEvent.type(screen.getByLabelText('Neues Passwort'), 'Password123')
    await userEvent.type(
      screen.getByLabelText('Neues Passwort bestätigen'),
      'Different123',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort zurücksetzen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Passwörter müssen übereinstimmen.',
    )
    expect(authMocks.resetPassword).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText('Neues Passwort bestätigen'))
    await userEvent.type(
      screen.getByLabelText('Neues Passwort bestätigen'),
      'Password123',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort zurücksetzen' }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Dein Passwort wurde zurückgesetzt.',
    )
    expect(authMocks.resetPassword).toHaveBeenCalledWith({
      token: 'reset-token',
      newPassword: 'Password123',
    })
    expect(screen.getByRole('link', { name: 'Zur Anmeldung' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('offers a new link for missing or rejected reset tokens', async () => {
    const app = render(
      <Provider>
        <ResetPasswordPage token={null} />
      </Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('ungültig, abgelaufen')
    expect(
      screen.getByRole('link', { name: 'Neuen Link anfordern' }),
    ).toHaveAttribute('href', '/forgot-password')
    app.unmount()
    authMocks.resetPassword.mockResolvedValue({
      error: { code: 'INVALID_TOKEN' },
    })
    render(
      <Provider>
        <ResetPasswordPage token="expired-token" />
      </Provider>,
    )
    await userEvent.type(screen.getByLabelText('Neues Passwort'), 'Password123')
    await userEvent.type(
      screen.getByLabelText('Neues Passwort bestätigen'),
      'Password123',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort zurücksetzen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ungültig, abgelaufen',
    )
    expect(
      screen.getByRole('link', { name: 'Neuen Link anfordern' }),
    ).toBeVisible()
  })

  it('reports password policy and reset service failures', async () => {
    authMocks.resetPassword.mockRejectedValue(new Error('offline'))
    render(
      <Provider>
        <ResetPasswordPage token="reset-token" />
      </Provider>,
    )
    await userEvent.type(screen.getByLabelText('Neues Passwort'), 'weak')
    await userEvent.type(
      screen.getByLabelText('Neues Passwort bestätigen'),
      'weak',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort zurücksetzen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
    expect(authMocks.resetPassword).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText('Neues Passwort'))
    await userEvent.type(screen.getByLabelText('Neues Passwort'), 'Password123')
    await userEvent.clear(screen.getByLabelText('Neues Passwort bestätigen'))
    await userEvent.type(
      screen.getByLabelText('Neues Passwort bestätigen'),
      'Password123',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Passwort zurücksetzen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Authentifizierungsdienst ist nicht erreichbar.',
    )
  })

  it('does not offer social sign-in during sign-in or registration', async () => {
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: null,
    })
    renderApp()

    for (const provider of ['Google', 'Microsoft', 'Apple'])
      expect(
        screen.queryByRole('button', { name: `Mit ${provider} fortfahren` }),
      ).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    expect(
      screen.getByRole('heading', { name: 'Konto erstellen' }),
    ).toBeVisible()
    for (const provider of ['Google', 'Microsoft', 'Apple'])
      expect(
        screen.queryByRole('button', { name: `Mit ${provider} fortfahren` }),
      ).not.toBeInTheDocument()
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
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse'),
      'alex@example.com',
    )
    await userEvent.type(screen.getByLabelText('Passwort'), 'Password123')
    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
    expect(
      screen.queryByRole('heading', { name: 'E-Mail bestätigen' }),
    ).not.toBeInTheDocument()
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
    expect(screen.queryByText('alex@example.com')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Rezepte' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Cookbook' })).toHaveAttribute(
      'href',
      '/',
    )
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Benutzermenü' }))
    expect(
      await screen.findByRole('menuitem', { name: 'Einstellungen' }),
    ).toHaveAttribute('href', '/settings')
    expect(
      screen.getByRole('menuitem', { name: 'Über Cookbook' }),
    ).toHaveAttribute('href', '/about')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Abmelden' }))

    expect(authMocks.signOut).toHaveBeenCalledOnce()
  })

  it.each([
    ['new', 'Rezept anlegen'],
    ['edit', 'Rezept bearbeiten'],
    ['settings', 'Einstellungen'],
    ['about', 'Über Cookbook'],
  ] as const)(
    'shows the %s route title in the signed-in shell',
    async (page, title) => {
      authMocks.useSession.mockReturnValue({
        data: {
          session: { id: 'test-session' },
          user: { email: 'alex@example.com', emailVerified: true },
        },
        isPending: false,
        error: null,
      })
      renderApp(page)

      expect(
        await screen.findByRole('heading', { level: 1, name: title }),
      ).toBeVisible()
    },
  )

  it('displays the build version and dated functionality changes', async () => {
    stubAboutAssets([
      {
        date: '2026-12-07',
        entries: [
          {
            sha: '1234567',
            subject: 'feat: add build information',
            type: 'feat',
          },
        ],
      },
    ])
    renderAboutPage()

    expect(await screen.findByText('2026-12-08 (abcdef0)')).toBeVisible()
    expect(screen.getByText('abcdef0')).toBeVisible()
    const dateHeading = screen.getByRole('heading', {
      level: 3,
      name: '2026-12-07',
    })
    expect(dateHeading).toBeVisible()
    expect(dateHeading).toHaveStyle({
      fontSize: 'var(--chakra-font-sizes-sm)',
    })
    const entry = screen.getByText('feat: add build information')
    expect(entry).toBeVisible()
    expect(entry).toHaveStyle({
      color: 'var(--chakra-colors-fg-muted)',
      fontSize: 'var(--chakra-font-sizes-sm)',
    })
    expect(
      screen.getByText(
        /Diese Liste zeigt alle als Funktionserweiterung oder Fehlerbehebung markierten Commits/,
      ),
    ).toBeVisible()
    expect(screen.getByRole('separator')).toBeVisible()
    const separator = screen.getByRole('separator')
    expect(separator).toHaveStyle({
      marginBottom: 'var(--chakra-spacing-4)',
    })
    expect(separator.parentElement).toHaveStyle({
      gap: 'var(--chakra-spacing-5)',
    })
    expect(
      screen.getByText(
        /Das Inventar umfasst alle im Lockfile erfassten direkten und transitiven Pakete/,
      ),
    ).toBeVisible()
  })

  it('initially shows 10 changelog entries and reveals older entries in batches', async () => {
    stubAboutAssets([
      { date: '2026-12-07', entries: makeChangelogEntries(1, 7) },
      { date: '2026-12-06', entries: makeChangelogEntries(8, 9) },
      { date: '2026-12-05', entries: makeChangelogEntries(17, 9) },
    ])
    renderAboutPage()

    expect(await screen.findByText('feat: change 1')).toBeVisible()
    expect(screen.getByText('feat: change 10')).toBeVisible()
    expect(screen.queryByText('feat: change 11')).not.toBeInTheDocument()
    expect(screen.queryByText('feat: change 17')).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    )
    expect(await screen.findByText('feat: change 20')).toBeVisible()
    expect(screen.queryByText('feat: change 21')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    ).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    )
    expect(await screen.findByText('feat: change 25')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    ).not.toBeInTheDocument()
  })

  it('shows an empty state when the changelog has no matching commits', async () => {
    stubAboutAssets([])
    renderAboutPage()

    expect(await screen.findByText('Keine Änderungen vorhanden.')).toBeVisible()
  })

  it('loads and displays all software components and available licenses on demand', async () => {
    const fetchMock = stubAboutAssets([], {
      bomFormat: 'CycloneDX',
      components: [
        {
          licenses: [{ license: { id: 'MIT' } }],
          name: '@tanstack/react-router',
          version: '1.2.3',
        },
        { name: 'unlicensed-package', version: '4.5.6' },
        ...Array.from({ length: 10 }, (_, index) => ({
          name: `transitive-package-${index + 1}`,
          version: '1.0.0',
        })),
      ],
    })
    renderAboutPage()

    await screen.findByText('2026-12-08 (abcdef0)')
    expect(fetchMock).not.toHaveBeenCalledWith('/about/sbom.json')
    await userEvent.click(
      screen.getByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )

    expect(
      await screen.findByText('@tanstack/react-router@1.2.3'),
    ).toBeVisible()
    expect(screen.getByText('unlicensed-package@4.5.6')).toBeVisible()
    expect(screen.getByText(/MIT/)).toBeVisible()
    expect(screen.getAllByText(/Lizenz nicht verfügbar/)).toHaveLength(11)
    expect(screen.getByText('12 Komponenten')).toBeVisible()
    expect(screen.getByText('transitive-package-10@1.0.0')).toBeVisible()
    expect(fetchMock).toHaveBeenCalledWith('/about/sbom.json')
  })

  it('shows spinners while transparency data and the inventory load', async () => {
    let releaseMetadata: () => void = () => {}
    let releaseInventory: () => void = () => {}
    const metadata = new Promise<void>((resolve) => {
      releaseMetadata = resolve
    })
    const inventory = new Promise<void>((resolve) => {
      releaseInventory = resolve
    })
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input.toString()
      if (url === '/about/sbom.json') {
        await inventory
        return Response.json({ bomFormat: 'CycloneDX', components: [] })
      }
      await metadata
      return Response.json(
        url === '/about/version.json'
          ? {
              buildDate: '2026-12-08',
              commit: 'abcdef0',
              version: '2026-12-08 (abcdef0)',
            }
          : url === '/api/about'
            ? { recognitionModel: null }
            : [],
      )
    })
    renderAboutPage()

    const pageStatus = screen
      .getByText('Transparenzdaten werden geladen …')
      .closest('[role="status"]')
    expect(pageStatus).not.toBeNull()
    expect(pageStatus?.querySelector('.chakra-spinner')).not.toBeNull()
    await act(() => releaseMetadata())
    await screen.findByText('2026-12-08 (abcdef0)')
    expect(
      screen.queryByText('Transparenzdaten werden geladen …'),
    ).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )
    const sectionText = screen.getByText('Abhängigkeiten werden geladen …')
    expect(sectionText).toBeVisible()
    const sectionStatus = sectionText.closest('[role="status"]')
    expect(sectionStatus?.querySelector('.chakra-spinner')).not.toBeNull()
    expect(screen.getByText('2026-12-08 (abcdef0)')).toBeVisible()
    await act(() => releaseInventory())
    expect(
      await screen.findByText('Keine Abhängigkeiten gefunden.'),
    ).toBeVisible()
  })

  it('shows an empty state when the software inventory has no components', async () => {
    stubAboutAssets([], { bomFormat: 'CycloneDX', components: [] })
    renderAboutPage()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )

    expect(
      await screen.findByText('Keine Abhängigkeiten gefunden.'),
    ).toBeVisible()
  })

  it('reports when the software inventory asset cannot be loaded', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    stubAboutAssets([], undefined, false)
    renderAboutPage()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Abhängigkeitsliste ist nicht verfügbar.',
    )
    expect(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    ).toBeVisible()
    expect(consoleError).toHaveBeenCalledWith(
      'Cookbook software inventory could not be loaded:',
      expect.any(Error),
    )
  })

  it('reports unavailable transparency data and retries it in place', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 503 }))
    renderAboutPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Transparenzdaten sind nicht verfügbar.',
    )
    expect(consoleError).toHaveBeenCalledWith(
      'Cookbook About page data could not be loaded:',
      expect.any(Error),
    )

    fetchMock.mockRestore()
    stubAboutAssets([])
    await userEvent.click(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Version' }),
    ).toBeVisible()
    expect(screen.getByText('2026-12-08 (abcdef0)')).toBeVisible()
  })

  it('confirms before signing out with an unsaved recipe draft', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      error: null,
    })
    authMocks.signOut.mockResolvedValue({ data: {}, error: null })
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    renderApp()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Mark draft changed' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Benutzermenü' }))
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Abmelden' }),
    )
    expect(authMocks.signOut).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Benutzermenü' }))
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Abmelden' }),
    )
    expect(authMocks.signOut).toHaveBeenCalledOnce()
    expect(confirm).toHaveBeenCalledTimes(2)
    confirm.mockRestore()
  })

  it('passes the session email to both header and settings avatars', () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: {
          name: 'Different',
          email: 'alex@example.com',
          emailVerified: true,
        },
      },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    renderApp('settings')

    expect(authMocks.userAvatarProps).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'alex@example.com' }),
    )
    expect(authMocks.avatarSettingsProps).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'alex@example.com' }),
    )
  })

  it('opens and dismisses the avatar menu with the keyboard', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { name: 'Alex', email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    renderApp()
    const user = userEvent.setup()
    const menuButton = screen.getByRole('button', { name: 'Benutzermenü' })
    menuButton.focus()
    await user.keyboard('{Enter}')
    expect(
      await screen.findByRole('menuitem', { name: 'Einstellungen' }),
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(menuButton).toHaveFocus())
  })

  it('reports sign-out failures from the avatar menu', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { name: 'Alex', email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    authMocks.signOut.mockResolvedValue({
      data: null,
      error: { code: 'UNEXPECTED_ERROR' },
    })
    renderApp()
    await userEvent.click(screen.getByRole('button', { name: 'Benutzermenü' }))
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Abmelden' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Abmeldung ist fehlgeschlagen',
    )
  })

  it('keeps password confirmation through revalidation but not across sessions', async () => {
    const user = {
      name: 'Alex',
      email: 'alex@example.com',
      emailVerified: true,
    }
    const sessionState = {
      data: { session: { id: 'session-a' }, user },
      isPending: false,
      isRefetching: false,
      error: null,
    }
    authMocks.useSession.mockReturnValue(sessionState)
    const app = renderApp('settings')
    await screen.findByText('Password settings')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Einstellungen' }),
    ).toBeVisible()
    const { onPasswordChange } =
      authMocks.passwordSettingsProps.mock.lastCall![0]

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      isRefetching: true,
    })
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    expect(screen.getByText('Password settings')).not.toBeVisible()
    act(() => onPasswordChange(true))

    authMocks.useSession.mockReturnValue(sessionState)
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    expect(await screen.findByText('Password changed')).toBeVisible()

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      data: { session: { id: 'session-b' }, user },
    })
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    expect(await screen.findByText('Password settings')).toBeVisible()
    expect(screen.queryByText('Password changed')).not.toBeInTheDocument()
  })

  it('remembers overview selections through revalidation but not across sessions', async () => {
    const user = { email: 'alex@example.com', emailVerified: true }
    const sessionState = {
      data: { session: { id: 'session-a' }, user },
      isPending: false,
      isRefetching: false,
      error: null,
    }
    authMocks.useSession.mockReturnValue(sessionState)
    const app = renderApp()
    const remembered = () =>
      screen.getByRole('status', { name: 'Remembered overview filters' })
    await screen.findByText('Private recipes')
    expect(remembered()).toHaveTextContent('{}')

    await userEvent.click(
      screen.getByRole('button', { name: 'Remember overview filters' }),
    )
    expect(remembered()).toHaveTextContent('{"tag":["vegan"]}')

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      isRefetching: true,
    })
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    authMocks.useSession.mockReturnValue(sessionState)
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    expect(remembered()).toHaveTextContent('{"tag":["vegan"]}')

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      data: { session: { id: 'session-b' }, user },
    })
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    await screen.findByText('Private recipes')
    expect(remembered()).toHaveTextContent('{}')
  })

  it('preserves recipe state while revalidating and replaces it for a new session', async () => {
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
        <TestApp />
      </Provider>,
    )
    expect(screen.getByText('Private recipes')).not.toBeVisible()
    expect(screen.getByRole('banner')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Benutzermenü' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Wird geladen')
    expect(firstScope.dispose).not.toHaveBeenCalled()

    authMocks.useSession.mockReturnValue({
      data: { session: { id: 'session-b' }, user },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    app.rerender(
      <Provider>
        <TestApp />
      </Provider>,
    )
    await screen.findByText('Private recipes')
    expect(authMocks.createRecipeScope).toHaveBeenLastCalledWith('session-b')
    expect(firstScope.dispose).toHaveBeenCalledOnce()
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
        <TestApp />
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
    expect(screen.getByText('Private recipes')).not.toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('Internetverbindung')

    online = true
    act(() => window.dispatchEvent(new Event('online')))
    expect(refetch).toHaveBeenCalledOnce()
    expect(screen.getByText('Private recipes')).not.toBeVisible()
    await act(() => finishRefetch())
    expect(screen.getByText('Private recipes')).toBeVisible()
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
    const recipes = await screen.findByText('Private recipes')
    const initialScope = authMocks.createRecipeScope.mock.results[0].value

    visibility = 'hidden'
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(recipes).not.toBeVisible()
    expect(refetch).not.toHaveBeenCalled()

    visibility = 'visible'
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(refetch).toHaveBeenCalledOnce()
    expect(recipes).not.toBeVisible()
    await act(() => finishRefetch())
    expect(recipes).toBeVisible()
    expect(authMocks.createRecipeScope).toHaveBeenCalledOnce()
    expect(initialScope.dispose).not.toHaveBeenCalled()
  })
  it('requires explicit confirmation before requesting account deletion', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        Response.json({ success: true, notificationSent: true }),
      )
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      error: null,
      refetch: vi.fn().mockResolvedValue(undefined),
    })
    renderApp('settings')

    expect(
      screen.getByRole('textbox', { name: 'E-Mail-Adresse' }),
    ).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Konto löschen' }))
    expect(fetchMock).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toBeVisible()
    expect(dialog).toHaveTextContent('kann nicht rückgängig gemacht werden')
    expect(dialog).toHaveTextContent('Gib bitte deine E-Mail-Adresse ein')
    expect(
      within(dialog).queryByText('alex@example.com'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Konto endgültig löschen' }),
    ).toBeDisabled()
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse zur Bestätigung'),
      'wrong@example.com',
    )
    expect(
      screen.getByRole('button', { name: 'Konto endgültig löschen' }),
    ).toBeDisabled()
    await userEvent.clear(
      screen.getByLabelText('E-Mail-Adresse zur Bestätigung'),
    )
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse zur Bestätigung'),
      'alex@example.com',
    )

    await userEvent.click(
      screen.getByRole('button', { name: 'Konto endgültig löschen' }),
    )

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/delete-user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cookbook-Session': 'test-session',
      },
      body: JSON.stringify({ confirmationEmail: 'alex@example.com' }),
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Konto und alle deine Rezepte wurden endgültig gelöscht',
    )
  })

  it('shows deletion and email failure through session revalidation but not across accounts', async () => {
    const user = {
      name: 'Alex',
      email: 'alex@example.com',
      emailVerified: true,
    }
    const sessionState = {
      data: { session: { id: 'session-a' }, user },
      isPending: false,
      isRefetching: false,
      error: null,
      refetch: vi.fn().mockResolvedValue(undefined),
    }
    let finishDeletion: (response: Response) => void = () => {}
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise((resolve) => {
        finishDeletion = resolve
      }),
    )
    authMocks.useSession.mockReturnValue(sessionState)
    const app = renderApp('settings')
    await userEvent.click(screen.getByRole('button', { name: 'Konto löschen' }))
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse zur Bestätigung'),
      'alex@example.com',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Konto endgültig löschen' }),
    )

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      isRefetching: true,
    })
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    await act(() => {
      finishDeletion(Response.json({ success: true, notificationSent: false }))
      return Promise.resolve()
    })
    authMocks.useSession.mockReturnValue(sessionState)
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    expect(await screen.findByRole('status')).toHaveTextContent('gelöscht')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bestätigungsmail konnte nicht versendet werden',
    )

    authMocks.useSession.mockReturnValue({
      ...sessionState,
      data: { session: { id: 'session-b' }, user },
    })
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    expect(
      screen.queryByText(/Bestätigungsmail konnte nicht versendet werden/),
    ).not.toBeInTheDocument()
  })

  it('does not expose settings to an unverified session', () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: false },
      },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    renderApp('settings')
    expect(screen.queryByText('Avatar settings')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Konto löschen' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  })

  it('reports an account deletion request failure in settings', async () => {
    authMocks.useSession.mockReturnValue({
      data: {
        session: { id: 'test-session' },
        user: { email: 'alex@example.com', emailVerified: true },
      },
      isPending: false,
      isRefetching: false,
      error: null,
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ code: 'SESSION_EXPIRED' }, { status: 400 }),
    )
    renderApp('settings')
    await userEvent.click(screen.getByRole('button', { name: 'Konto löschen' }))
    await userEvent.type(
      screen.getByLabelText('E-Mail-Adresse zur Bestätigung'),
      'alex@example.com',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Konto endgültig löschen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bitte melde dich erneut an',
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

  it('retries the session check from the error state without reloading the page', async () => {
    const refetch = vi.fn().mockResolvedValue(undefined)
    authMocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
      isRefetching: false,
      error: { message: 'unavailable' },
      refetch,
    })
    renderApp()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Die Sitzung konnte nicht geladen werden',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    )

    await waitFor(() => expect(refetch).toHaveBeenCalled())
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Die Sitzung konnte nicht geladen werden',
    )
  })
})
