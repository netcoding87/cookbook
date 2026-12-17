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
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { HttpResponse, http } from 'msw'
import { AuthenticatedApp } from './AuthenticatedApp'
import { SignedInRecipes } from './SignedInRecipes'
import type { AnchorHTMLAttributes } from 'react'
import { Provider } from '@/components/ui/provider'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { server } from '@/test/msw/server'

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
  broadcast: vi.fn(),
  passwordSettingsProps: vi.fn(),
  avatarSettingsProps: vi.fn(),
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

let systemIsDark = false
const themeListeners = new Set<(event: MediaQueryListEvent) => void>()

beforeEach(() => {
  server.use(
    http.get('*/api/avatar', () => new HttpResponse(null, { status: 404 })),
  )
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

type TestPage = 'recipes' | 'settings'

function TestApp({ page = 'recipes' }: { page?: TestPage }) {
  routerMocks.pathname = page === 'settings' ? '/settings' : '/'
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

    expect(
      within(screen.getByRole('button', { name: 'Benutzermenü' })).getByText(
        'a',
      ),
    ).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'E-Mail-Adresse' })).toHaveValue(
      'alex@example.com',
    )
    expect(authMocks.avatarSettingsProps).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'alex@example.com' }),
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
    let finishDeletion: () => void = () => {}
    const deletion = new Promise<void>((resolve) => {
      finishDeletion = resolve
    })
    server.use(
      http.post('*/api/auth/delete-user', async () => {
        await deletion
        return HttpResponse.json({ success: true, notificationSent: false })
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
    await act(() => finishDeletion())
    authMocks.useSession.mockReturnValue(sessionState)
    app.rerender(
      <Provider>
        <TestApp page="settings" />
      </Provider>,
    )
    expect(
      await screen.findByText(
        'Dein Konto und alle deine Rezepte wurden endgültig gelöscht.',
      ),
    ).toHaveAttribute('role', 'status')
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
