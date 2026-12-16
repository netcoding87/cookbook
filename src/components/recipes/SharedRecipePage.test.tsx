// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SharedRecipePage } from './SharedRecipePage'
import { Provider } from '@/components/ui/provider'

type TestSession = {
  data: { user: { emailVerified: boolean } } | null
  isPending: boolean
}

const mocks = vi.hoisted(() => {
  const session: TestSession = { data: null, isPending: false }
  return { navigate: vi.fn(), session }
})

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mocks.navigate,
}))

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: () => mocks.session },
}))

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  cleanup()
  mocks.session = { data: null, isPending: false }
  mocks.navigate.mockReset()
  localStorage.clear()
  document.documentElement.classList.remove('light', 'dark')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('shared recipe reading view', () => {
  it('shows recipe details without owner actions and reloads the current version', async () => {
    const recipe = {
      id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
      name: 'Suppe',
      subtitle: 'Lecker',
      category: '11',
      tags: ['vegan'],
      rating: 5,
      difficulty: 'easy',
      servings: '4 Personen',
      preparationTime: '10 Min',
      cookingTime: '20 Min',
      restTime: '1 Stunde',
      ingredients: [{ amount: '2', unit: '7', name: 'Salz' }],
      preparations: '<p>Kochen</p><script>alert(1)</script>',
      source: 'Kochbuch',
      hasImage: true,
    }
    const fetchMock = vi.fn().mockResolvedValue(Response.json(recipe))
    vi.stubGlobal('fetch', fetchMock)
    const page = () => (
      <ChakraProvider value={defaultSystem}>
        <SharedRecipePage token="share-token" />
      </ChakraProvider>
    )
    const view = render(page())
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    const accountLink = screen.getByRole('link', {
      name: 'Erstelle ein Konto oder melde dich an.',
    })
    expect(accountLink).toBeVisible()
    expect(accountLink).toHaveAttribute('href', '/')
    expect(screen.getByRole('separator', { hidden: true })).toBeVisible()
    for (const text of [
      'Lecker',
      'vegan',
      'Vorbereitungszeit: 10 Min',
      'Back- / Kochzeit: 20 Min',
      'Ruhezeit: 1 Stunde',
      '2 g Salz',
      'Kochen',
      'Quelle: Kochbuch',
    ])
      expect(screen.getByText(text)).toBeVisible()
    expect(screen.getByRole('img', { name: 'Suppe' })).toHaveAttribute(
      'src',
      '/api/shared-recipe-image?token=share-token',
    )
    for (const name of [
      'Benutzermenü',
      'Zurück zu den Rezepten',
      'Drucken / PDF',
      'Bearbeiten',
      'Löschen',
      'Rezept über Link teilen',
    ])
      expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Rezepte' })).toBeNull()
    expect(
      screen.getByRole('heading', { name: 'Suppe', level: 1 }),
    ).toBeVisible()
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Suppe' }),
    )
    expect(screen.queryByText('alert(1)')).toBeNull()
    fireEvent.error(screen.getByRole('img', { name: 'Suppe' }))
    expect(
      screen.getByRole('img', {
        name: 'Suppe: Bild konnte nicht geladen werden',
      }),
    ).toBeVisible()
    expect(
      screen.getByText('Das Rezeptbild konnte nicht geladen werden.'),
    ).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Kochen')).toBeVisible()

    view.unmount()
    fetchMock.mockResolvedValue(Response.json({ ...recipe, name: 'Neu' }))
    render(page())
    expect(await screen.findByRole('heading', { name: 'Neu' })).toBeVisible()
  })

  it('shows a spinner while the shared recipe loads', async () => {
    let respond: ((response: Response) => void) | undefined
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            respond = resolve
          }),
      ),
    )
    render(
      <ChakraProvider value={defaultSystem}>
        <SharedRecipePage token="share-token" />
      </ChakraProvider>,
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Rezept wird geladen …',
    )
    respond?.(
      Response.json({
        id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
        name: 'Suppe',
      }),
    )
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    expect(screen.queryByText('Rezept wird geladen …')).not.toBeInTheDocument()
  })

  it('defaults to the system theme and lets visitors change it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    )
    render(
      <Provider>
        <SharedRecipePage token="invalid" />
      </Provider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Darstellung' }))
    expect(
      screen.getByRole('menuitemradio', { name: 'System' }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).toHaveClass('dark')
    await user.click(screen.getByRole('menuitemradio', { name: 'Hell' }))
    expect(document.documentElement).toHaveClass('light')
    expect(localStorage.getItem('theme')).toBe('light')
  })

  it('shows an unavailable message for a disabled link', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    )
    render(
      <ChakraProvider value={defaultSystem}>
        <SharedRecipePage token="invalid" />
      </ChakraProvider>,
    )
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Das geteilte Rezept ist nicht verfügbar.',
      }),
    ).toBeVisible()
    const main = screen.getByRole('main')
    expect(within(main).queryByRole('button')).not.toBeInTheDocument()
    expect(within(main).queryByRole('link')).not.toBeInTheDocument()
    expect(
      within(main).queryByRole('separator', { hidden: true }),
    ).not.toBeInTheDocument()
    expect(within(main).queryByRole('img')).not.toBeInTheDocument()
    expect(main.querySelector('img')).toHaveAttribute(
      'src',
      '/illustrations/unavailable-recipe.svg',
    )
  })

  it('reports server failures instead of showing the unavailable state and retries in place', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)
    render(
      <ChakraProvider value={defaultSystem}>
        <SharedRecipePage token="invalid" />
      </ChakraProvider>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das geteilte Rezept konnte nicht geladen werden.',
    )
    expect(
      screen.queryByRole('link', {
        name: 'Erstelle ein Konto oder melde dich an.',
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('separator', { hidden: true }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Das geteilte Rezept ist nicht verfügbar.'),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das geteilte Rezept konnte nicht geladen werden.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows metadata lookup failures as errors rather than unavailable links', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    render(
      <ChakraProvider value={defaultSystem}>
        <SharedRecipePage metadataError token="invalid" />
      </ChakraProvider>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das geteilte Rezept konnte nicht geladen werden.',
    )
    expect(
      screen.queryByText('Das geteilte Rezept ist nicht verfügbar.'),
    ).not.toBeInTheDocument()
  })

  describe("adding to one's own recipes", () => {
    const token = 'S'.repeat(43)

    function renderSharedRecipe() {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json({
            id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
            name: 'Suppe',
          }),
        ),
      )
      render(
        <ChakraProvider value={defaultSystem}>
          <SharedRecipePage token={token} />
        </ChakraProvider>,
      )
      return screen.findByRole('heading', { name: 'Suppe' })
    }

    it('offers signed-in visitors the add action instead of the account prompt', async () => {
      mocks.session = {
        data: { user: { emailVerified: true } },
        isPending: false,
      }
      await renderSharedRecipe()

      expect(
        screen.queryByRole('link', {
          name: 'Erstelle ein Konto oder melde dich an.',
        }),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('separator', { hidden: true })).toBeVisible()
      await userEvent.click(
        screen.getByRole('button', { name: 'Zu meinen Rezepten hinzufügen' }),
      )
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/new',
        state: { importShareToken: token },
      })
    })

    it.each([
      ['signed-out', { data: null, isPending: false }],
      [
        'unverified',
        { data: { user: { emailVerified: false } }, isPending: false },
      ],
    ] as const)(
      'keeps the account prompt for %s visitors',
      async (_name, session) => {
        mocks.session = session
        await renderSharedRecipe()
        expect(
          screen.getByRole('link', {
            name: 'Erstelle ein Konto oder melde dich an.',
          }),
        ).toBeVisible()
        expect(
          screen.queryByRole('button', {
            name: 'Zu meinen Rezepten hinzufügen',
          }),
        ).not.toBeInTheDocument()
      },
    )

    it('shows neither prompt nor action while the session is loading', async () => {
      mocks.session = { data: null, isPending: true }
      await renderSharedRecipe()
      expect(
        screen.queryByRole('link', {
          name: 'Erstelle ein Konto oder melde dich an.',
        }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Zu meinen Rezepten hinzufügen' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('separator', { hidden: true }),
      ).not.toBeInTheDocument()
    })

    it('hides the add action for unavailable recipes', async () => {
      mocks.session = {
        data: { user: { emailVerified: true } },
        isPending: false,
      }
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
      )
      render(
        <ChakraProvider value={defaultSystem}>
          <SharedRecipePage token={token} />
        </ChakraProvider>,
      )
      expect(
        await screen.findByRole('heading', {
          name: 'Das geteilte Rezept ist nicht verfügbar.',
        }),
      ).toBeVisible()
      expect(
        screen.queryByRole('button', { name: 'Zu meinen Rezepten hinzufügen' }),
      ).not.toBeInTheDocument()
    })
  })
})
