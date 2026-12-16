// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import {
  act,
  cleanup,
  fireEvent,
  render as renderWithoutSession,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecipesPage } from './RecipesPage'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeEditorPage } from './RecipeEditorPage'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { RecipeOverviewSearchContext } from './RecipeOverviewSearchContext'
import { RecipeViewPage } from './RecipeViewPage'
import type { RecipeDraft } from './RecipeDraftContext'
import type { Recipe } from '@/lib/recipe'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'
import { RecipeConflictError, createRecipeScope } from '@/db/collections'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  load: vi.fn(),
  getRecipeShare: vi.fn(),
  setRecipeShare: vi.fn(),
  delete: vi.fn(),
  blocker: vi.fn(),
  navigate: vi.fn(),
  searchChanges: [] as Array<RecipeOverviewSearch>,
  replacedSearchChanges: 0,
  deferSearchChanges: false,
  deferredSearchChanges: [] as Array<() => void>,
  navigateExternally: (_search: RecipeOverviewSearch) => {},
  setFeedback: vi.fn(),
  isLoading: false,
  isError: false,
  joditConfig: null as { buttons?: Array<string>; width?: string } | null,
  syncStatus: { failed: false, synced: false },
  syncListeners: new Set<() => void>(),
  recipes: [
    {
      id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
      name: 'Suppe',
      revision: 1,
      tags: ['vegan'],
    },
    { id: 'd0ad6b0a-a003-40b5-b9a2-65a832f0be82', name: 'Suppe', revision: 2 },
  ] as Array<Recipe>,
}))
const defaultRecipes = mocks.recipes.map((recipe) => ({ ...recipe }))

vi.mock('jodit-react', async () => {
  const React = await import('react')
  return {
    default: ({
      value,
      onChange,
      config,
    }: {
      value?: string
      onChange?: (value: string) => void
      config?: { buttons?: Array<string>; width?: string }
    }) => {
      mocks.joditConfig = config ?? null
      return React.createElement('div', {
        'aria-label': 'Zubereitung',
        'aria-multiline': 'true',
        className: 'jodit-wysiwyg',
        contentEditable: true,
        dangerouslySetInnerHTML: { __html: value ?? '' },
        onInput: (event) => onChange?.(event.currentTarget.innerHTML),
        role: 'textbox',
      })
    },
  }
})

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react')
  return {
    Link: ({
      children,
      params,
      preload,
      search,
      to,
      ...props
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
      params?: { id: string }
      preload?: string
      search?: Record<string, unknown>
      to: string
    }) => {
      const path = params ? to.replace('$id', params.id) : to
      const query =
        search && Object.keys(search).length
          ? `?${new URLSearchParams(
              Object.entries(search).map(([key, value]) => [
                key,
                JSON.stringify(value),
              ]),
            ).toString()}`
          : ''
      return React.createElement(
        'a',
        { 'data-preload': preload, href: `${path}${query}`, ...props },
        children,
      )
    },
    useBlocker: mocks.blocker,
    useNavigate: () => mocks.navigate,
    useRouterState: ({
      select,
    }: {
      select: (state: { location: { state: object } }) => unknown
    }) => select({ location: { state: {} } }),
  }
})
vi.mock('@tanstack/react-db', () => ({
  useLiveQuery: () => ({
    data: mocks.recipes,
    isLoading: mocks.isLoading,
    isError: mocks.isError,
  }),
}))
vi.mock('@/db/collections', () => ({
  RecipeConflictError: class extends Error {},
  initialRecipeSyncStatus: { failed: false, synced: false },
  syncBlockedMessage:
    'Rezepte werden gerade nicht synchronisiert. Änderungen sind vorübergehend nicht möglich.',
  createRecipeScope: () => {
    return {
      collection: { delete: mocks.delete },
      createRecipe: mocks.create,
      updateRecipe: mocks.update,
      loadRecipe: mocks.load,
      getRecipeShare: mocks.getRecipeShare,
      setRecipeShare: mocks.setRecipeShare,
      getSyncStatus: () => mocks.syncStatus,
      subscribeToSync: (listener: () => void) => {
        mocks.syncListeners.add(listener)
        return () => mocks.syncListeners.delete(listener)
      },
    }
  },
}))

function setSyncStatus(status: { failed: boolean; synced: boolean }) {
  mocks.syncStatus = status
  mocks.syncListeners.forEach((listener) => listener())
}

afterEach(() => {
  cleanup()
  mocks.recipes = defaultRecipes.map((recipe) => ({ ...recipe }))
  vi.restoreAllMocks()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  mocks.isLoading = false
  mocks.isError = false
  mocks.syncStatus = { failed: false, synced: false }
  mocks.syncListeners.clear()
  mocks.searchChanges = []
  mocks.replacedSearchChanges = 0
  mocks.deferSearchChanges = false
  mocks.deferredSearchChanges = []
})

beforeEach(() => {
  mocks.getRecipeShare.mockResolvedValue({ enabled: false, token: null })
  mocks.load.mockImplementation((id: string) => {
    const recipe = mocks.recipes.find((item) => item.id === id)
    return recipe
      ? Promise.resolve(recipe)
      : Promise.reject(new Error('Recipe not found'))
  })
})

/** Provides the session-level overview memory that pages expect. */
function render(ui: React.ReactElement) {
  const overviewSearch = { current: {} }
  return renderWithoutSession(ui, {
    wrapper: ({ children }) => (
      <RecipeOverviewSearchContext.Provider value={overviewSearch}>
        {children}
      </RecipeOverviewSearchContext.Provider>
    ),
  })
}

function ListPageHarness({
  initialSearch,
}: {
  initialSearch: RecipeOverviewSearch
}) {
  const [search, setSearch] = useState(initialSearch)
  mocks.navigateExternally = setSearch
  return (
    <RecipesPage
      onSearchChange={(next, options) => {
        mocks.searchChanges.push(next)
        if (options?.replace) mocks.replacedSearchChanges += 1
        // Like the router, URL updates may arrive after later keystrokes.
        if (mocks.deferSearchChanges)
          mocks.deferredSearchChanges.push(() => setSearch(next))
        else setSearch(next)
      }}
      scope={createRecipeScope('test-session')}
      search={search}
    />
  )
}

function renderListPage(
  feedbackMessage = '',
  initialSearch: RecipeOverviewSearch = {},
  overviewSearch: { current: RecipeOverviewSearch } = { current: {} },
) {
  return render(
    <ChakraProvider value={defaultSystem}>
      <RecipeDraftContext.Provider value={{ current: null }}>
        <RecipeOverviewSearchContext.Provider value={overviewSearch}>
          <RecipeFeedbackContext.Provider
            value={{ message: feedbackMessage, setMessage: mocks.setFeedback }}
          >
            <ListPageHarness initialSearch={initialSearch} />
          </RecipeFeedbackContext.Provider>
        </RecipeOverviewSearchContext.Provider>
      </RecipeDraftContext.Provider>
    </ChakraProvider>,
  )
}

function renderEditorPage(
  recipeId?: string,
  draft: RecipeDraft | null = null,
  overviewSearch: { current: RecipeOverviewSearch } = { current: {} },
) {
  return render(
    <ChakraProvider value={defaultSystem}>
      <RecipeDraftContext.Provider value={{ current: draft }}>
        <RecipeOverviewSearchContext.Provider value={overviewSearch}>
          <RecipeFeedbackContext.Provider
            value={{ message: '', setMessage: mocks.setFeedback }}
          >
            <RecipeEditorPage
              recipeId={recipeId}
              scope={createRecipeScope('test-session')}
            />
          </RecipeFeedbackContext.Provider>
        </RecipeOverviewSearchContext.Provider>
      </RecipeDraftContext.Provider>
    </ChakraProvider>,
  )
}

async function openRecipeActions() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  await userEvent.click(
    await screen.findByRole('button', { name: 'Weitere Aktionen' }),
  )
  return screen.findByRole('menu')
}

async function selectRecipeAction(name: string) {
  const menu = await openRecipeActions()
  await userEvent.click(within(menu).getByRole('menuitem', { name }))
}

function renderViewPage(
  recipeId = mocks.recipes[0].id,
  feedbackMessage = '',
  overviewSearch: { current: RecipeOverviewSearch } = { current: {} },
) {
  return render(
    <ChakraProvider value={defaultSystem}>
      <RecipeOverviewSearchContext.Provider value={overviewSearch}>
        <RecipeFeedbackContext.Provider
          value={{ message: feedbackMessage, setMessage: mocks.setFeedback }}
        >
          <RecipeViewPage
            recipeId={recipeId}
            scope={createRecipeScope('test-session')}
          />
        </RecipeFeedbackContext.Provider>
      </RecipeOverviewSearchContext.Provider>
    </ChakraProvider>,
  )
}

function recipeWithDetails(
  id: string,
  name: string,
  details: Partial<Recipe>,
): Recipe {
  return {
    id,
    name,
    ...details,
  }
}

describe('RecipesPage', () => {
  it('offers recipe creation when the collection is empty', async () => {
    mocks.recipes = []
    renderListPage('Gespeichert')

    expect(
      screen.getByRole('heading', { name: 'Noch keine Rezepte vorhanden.' }),
    ).toBeVisible()
    const create = screen.getByRole('link', { name: 'Erstes Rezept anlegen' })
    expect(create).toHaveAttribute('href', '/new')
    create.addEventListener('click', (event) => event.preventDefault(), {
      once: true,
    })
    await userEvent.click(create)
    expect(mocks.setFeedback).toHaveBeenCalledWith('')
  })

  it('clears every filter from the no-results state', async () => {
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Suppe', {
        category: '2',
        difficulty: 'easy',
        rating: 2,
        tags: ['vegan'],
      }),
    ]
    renderListPage()

    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Weitere anzeigen' }),
    )
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Hauptgerichte' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mittel' }))
    await userEvent.click(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'vegan' }))
    expect(screen.getByText('Suppe')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )
    expect(
      screen.getByRole('heading', {
        name: 'Keine passenden Rezepte gefunden.',
      }),
    ).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: 'Suche und Filter zurücksetzen' }),
    )
    expect(screen.getByText('Suppe')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    expect(
      screen.getByRole('checkbox', { name: 'Hauptgerichte' }),
    ).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Mittel' })).not.toBeChecked()
    expect(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    ).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).not.toBeChecked()
  })

  it('opens the browser print dialog for the cooking view', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    mocks.recipes[0] = {
      ...mocks.recipes[0],
      category: '2',
      rating: 4,
      difficulty: 'easy',
      hasImage: true,
    }
    renderViewPage()
    expect(
      screen.queryByRole('button', { name: 'Drucken / PDF' }),
    ).not.toBeInTheDocument()
    await selectRecipeAction('Drucken / PDF')
    expect(print).toHaveBeenCalledOnce()
    for (const element of [
      screen.getByText('vegan'),
      screen.getByText('Einfach'),
      screen.getByRole('img', { name: 'Bewertung: 4 von 5 Sternen' }),
      screen.getByRole('img', { name: 'Suppe' }),
    ]) {
      expect(element.closest('[data-print-hide]')).toBeNull()
    }
    expect(
      screen.getByText('Suppen').closest('[data-print-hide]'),
    ).not.toBeNull()
    expect(
      screen
        .getByRole('link', { name: 'Bearbeiten' })
        .closest('[data-print-hide]'),
    ).not.toBeNull()
  })

  it('prepares the editor while the recipe is read', async () => {
    renderViewPage()

    expect(
      await screen.findByRole('link', { name: 'Bearbeiten' }),
    ).toHaveAttribute('data-preload', 'render')
  })

  it('enables sharing and copies the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    mocks.setRecipeShare.mockResolvedValue({
      enabled: true,
      token: 'share-token',
    })
    renderViewPage()
    expect(
      await screen.findByText(
        'Jeder mit dem Link kann das Rezept sehen und weitergeben.',
      ),
    ).toBeVisible()
    expect(
      screen.queryByText(/Einschalten entsteht ein neuer Link/),
    ).not.toBeInTheDocument()
    const toggle = await screen.findByRole('checkbox', {
      name: 'Rezept über Link teilen',
    })
    expect(
      toggle.closest('[data-print-hide]')?.querySelector('[role="separator"]'),
    ).not.toBeNull()
    await waitFor(() => expect(toggle).toBeEnabled())
    fireEvent.click(toggle)
    const link = await screen.findByRole('textbox', { name: 'Rezeptlink' })
    expect(link).toHaveValue(`${window.location.origin}/share/share-token`)
    expect(mocks.setRecipeShare).toHaveBeenCalledWith(mocks.recipes[0].id, true)
    const copyButton = screen.getByRole('button', { name: 'Link kopieren' })
    expect(link.parentElement).toContainElement(copyButton)
    fireEvent.click(copyButton)
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/share/share-token`,
      ),
    )
    const toast = await screen.findByText('Link kopiert.')
    expect(toast).toBeVisible()
    expect(
      toast.closest('[data-scope="toast"][data-part="root"]'),
    ).not.toBeNull()
  })

  it('reports a sharing failure without changing the displayed state', async () => {
    mocks.setRecipeShare.mockRejectedValue(new Error('offline'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderViewPage()
    const toggle = await screen.findByRole('checkbox', {
      name: 'Rezept über Link teilen',
    })
    await waitFor(() => expect(toggle).toBeEnabled())
    fireEvent.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezeptfreigabe konnte nicht gespeichert werden.',
    )
    await waitFor(() => expect(toggle).not.toBeChecked())
  })

  it('disables sharing and reports copy failures', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.getRecipeShare.mockResolvedValue({
      enabled: true,
      token: 'share-token',
    })
    mocks.setRecipeShare.mockResolvedValue({ enabled: false, token: null })
    renderViewPage()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Link kopieren' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezeptlink konnte nicht kopiert werden.',
    )
    expect(screen.queryByText('Link kopiert.')).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Rezeptlink' })).toBeNull(),
    )
    expect(mocks.setRecipeShare).toHaveBeenCalledWith(
      mocks.recipes[0].id,
      false,
    )
  })

  it('does not show a stale copy success after a later copy fails', async () => {
    let finishCopy = () => {}
    const pendingCopy = new Promise<void>((resolve) => {
      finishCopy = resolve
    })
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: {
        writeText: vi
          .fn()
          .mockReturnValueOnce(pendingCopy)
          .mockRejectedValueOnce(new Error('denied')),
      },
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.getRecipeShare.mockResolvedValue({
      enabled: true,
      token: 'share-token',
    })
    renderViewPage()
    const copyButton = await screen.findByRole('button', {
      name: 'Link kopieren',
    })
    fireEvent.click(copyButton)
    fireEvent.click(copyButton)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezeptlink konnte nicht kopiert werden.',
    )
    await act(() => {
      finishCopy()
      return pendingCopy
    })
    expect(screen.queryByText('Link kopiert.')).not.toBeInTheDocument()
  })

  it('does not repeat the recipe page heading inside the list', () => {
    renderListPage()

    expect(
      screen.queryByRole('heading', { name: 'Rezepte' }),
    ).not.toBeInTheDocument()
  })

  it('does not show the introductory recipe-list text', () => {
    renderListPage()

    expect(
      screen.queryByText('Deine Rezepte an einem Ort.'),
    ).not.toBeInTheDocument()
  })

  it('shows recipe tile metadata without edit or delete actions', () => {
    const longTitle =
      'A very long recipe title that should be truncated on a single line'
    mocks.recipes = [
      {
        ...mocks.recipes[0],
        name: longTitle,
        category: '10',
        difficulty: 'medium',
        hasImage: true,
        rating: 4,
      },
      {
        ...mocks.recipes[1],
        name: 'Unrated placeholder',
        category: null,
        difficulty: null,
        hasImage: false,
        rating: null,
      },
      recipeWithDetails(
        'e0ad6b0a-a003-40b5-b9a2-65a832f0be82',
        'Rated placeholder',
        {
          category: '11',
          difficulty: 'easy',
          hasImage: false,
          rating: 2,
        },
      ),
      recipeWithDetails(
        'f0ad6b0a-a003-40b5-b9a2-65a832f0be82',
        'Unrated image',
        {
          category: '10',
          difficulty: 'hard',
          hasImage: true,
          rating: null,
        },
      ),
    ]

    renderListPage()
    const getRecipeCard = (recipeName: string) => {
      const card = screen.getByText(recipeName).closest('li')
      if (!card) throw new Error(`Expected recipe tile for ${recipeName}`)
      return within(card)
    }

    expect(
      screen.queryByRole('group', { name: 'Rezeptansicht' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Kachelansicht' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Listenansicht' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: longTitle })).toHaveAttribute(
      'loading',
      'lazy',
    )
    expect(
      screen.getByRole('img', { name: 'Unrated placeholder: kein Bild' }),
    ).toBeVisible()
    expect(
      screen.getByRole('img', { name: 'Rated placeholder: kein Bild' }),
    ).toContainHTML('<svg')
    expect(screen.queryByText('Kein Bild')).not.toBeInTheDocument()
    const fourStarRating = getRecipeCard(longTitle).getByRole('img', {
      name: 'Bewertung: 4 von 5 Sternen',
    })
    const twoStarRating = getRecipeCard('Rated placeholder').getByRole('img', {
      name: 'Bewertung: 2 von 5 Sternen',
    })
    expect(fourStarRating.querySelectorAll('svg')).toHaveLength(5)
    expect(twoStarRating.querySelectorAll('svg')).toHaveLength(5)
    expect(fourStarRating).not.toHaveTextContent('4 / 5')
    expect(twoStarRating).not.toHaveTextContent('2 / 5')
    expect(screen.queryByText('Bewertung: 4 / 5')).not.toBeInTheDocument()
    expect(screen.queryByText('Kategorie: Sonstiges')).not.toBeInTheDocument()
    expect(screen.queryByText('Schwierigkeit: Mittel')).not.toBeInTheDocument()
    expect(getRecipeCard(longTitle).getByText('Sonstiges')).toBeVisible()
    expect(
      getRecipeCard('Unrated placeholder').getByText('Keine Kategorie'),
    ).toBeVisible()
    expect(getRecipeCard(longTitle).getByText('Mittel')).toBeVisible()
    expect(
      getRecipeCard('Rated placeholder').getByText('Einfach'),
    ).toBeVisible()
    expect(getRecipeCard('Unrated image').getByText('Schwer')).toBeVisible()
    for (const [recipeName, difficulty, palette] of [
      [longTitle, 'Mittel', 'yellow'],
      ['Rated placeholder', 'Einfach', 'green'],
      ['Unrated image', 'Schwer', 'red'],
    ]) {
      expect(
        getComputedStyle(
          getRecipeCard(recipeName).getByText(difficulty),
        ).getPropertyValue('--chakra-colors-color-palette-subtle'),
      ).toBe(`var(--chakra-colors-${palette}-subtle)`)
    }
    expect(getRecipeCard(longTitle).getByText('Sonstiges')).toHaveStyle({
      fontSize: 'var(--chakra-font-sizes-sm)',
      marginTop: 'var(--chakra-spacing-1)',
    })
    expect(screen.queryByText('Keine Angabe')).not.toBeInTheDocument()
    expect(screen.getByText(longTitle)).toHaveStyle({
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    })

    expect(
      getRecipeCard(longTitle).getByRole('link', { name: longTitle }),
    ).toHaveAttribute('href', `/${mocks.recipes[0].id}`)
    expect(
      getRecipeCard(longTitle).queryByText('Bearbeiten'),
    ).not.toBeInTheDocument()
    expect(
      getRecipeCard(longTitle).queryByText('Löschen'),
    ).not.toBeInTheDocument()
    for (const recipeName of ['Unrated placeholder', 'Unrated image']) {
      expect(
        getRecipeCard(recipeName).queryByRole('img', {
          name: /Bewertung: \d von 5 Sternen/,
        }),
      ).not.toBeInTheDocument()
    }
    expect(
      getRecipeCard('Unrated placeholder').queryByText('Einfach'),
    ).not.toBeInTheDocument()
    expect(
      getRecipeCard('Unrated placeholder').queryByText('Mittel'),
    ).not.toBeInTheDocument()
    expect(
      getRecipeCard('Unrated placeholder').queryByText('Schwer'),
    ).not.toBeInTheDocument()
  })

  it('combines filters, includes descendant categories, excludes unrated recipes, and requires every selected tag', async () => {
    mocks.recipes = [
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000001',
        'Parent match',
        {
          category: '10',
          difficulty: 'medium',
          rating: 4,
          tags: ['vegan', 'quick'],
        },
      ),
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'Child match', {
        category: '11',
        difficulty: 'medium',
        rating: 5,
        tags: ['vegan', 'quick', 'spicy'],
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000003', 'Missing tag', {
        category: '11',
        difficulty: 'medium',
        rating: 5,
        tags: ['vegan'],
      }),
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000004',
        'Below rating',
        {
          category: '11',
          difficulty: 'medium',
          rating: 3,
          tags: ['vegan', 'quick'],
        },
      ),
      recipeWithDetails('a0000000-0000-4000-8000-000000000005', 'Unrated', {
        category: '11',
        difficulty: 'medium',
        rating: null,
        tags: ['vegan', 'quick'],
      }),
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000006',
        'Wrong difficulty',
        {
          category: '11',
          difficulty: 'easy',
          rating: 5,
          tags: ['vegan', 'quick'],
        },
      ),
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000007',
        'Wrong category',
        {
          category: '1',
          difficulty: 'medium',
          rating: 5,
          tags: ['vegan', 'quick'],
        },
      ),
    ]

    renderListPage()

    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Weitere anzeigen' }),
    )
    const ratingGroup = screen.getByRole('radiogroup', { name: 'Bewertung' })
    expect(ratingGroup).toBeVisible()
    expect(within(ratingGroup).getAllByRole('radio')).toHaveLength(5)
    expect(
      within(ratingGroup).queryByRole('radio', { name: 'Alle Bewertungen' }),
    ).not.toBeInTheDocument()
    const draftRatingGroup = screen.getByRole('radiogroup', {
      name: 'Bewertung',
    })
    for (const radio of within(draftRatingGroup).getAllByRole('radio')) {
      expect(radio).not.toBeChecked()
    }
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sonstiges' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mittel' }))
    await userEvent.click(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'vegan' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'quick' }))

    expect(screen.getByText('Missing tag')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )

    expect(screen.getByText('Parent match')).toBeVisible()
    expect(screen.getByText('Child match')).toBeVisible()
    expect(screen.queryByText('Missing tag')).not.toBeInTheDocument()
    expect(screen.queryByText('Below rating')).not.toBeInTheDocument()
    expect(screen.queryByText('Unrated')).not.toBeInTheDocument()
    expect(screen.queryByText('Wrong difficulty')).not.toBeInTheDocument()
    expect(screen.queryByText('Wrong category')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filter (5)' }))
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Hauptgerichte' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Einfach' }))
    expect(
      screen.getByRole('button', { name: 'Filter (5)', hidden: true }),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )
    expect(screen.getByRole('button', { name: 'Filter (7)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.getByText('Wrong category')).toBeVisible()
    expect(screen.getByText('Wrong difficulty')).toBeVisible()
    expect(screen.queryByText('Missing tag')).not.toBeInTheDocument()
    expect(screen.queryByText('Unrated')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filter (7)' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    expect(
      screen.getByRole('button', { name: 'Filter (7)', hidden: true }),
    ).toHaveAttribute('aria-expanded', 'true')
    const resetRatingGroup = screen.getByRole('radiogroup', {
      name: 'Bewertung',
    })
    for (const radio of within(resetRatingGroup).getAllByRole('radio')) {
      expect(radio).not.toBeChecked()
    }
    expect(screen.getByRole('checkbox', { name: 'Mittel' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Einfach' })).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Hauptgerichte' }),
    ).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'quick' })).not.toBeChecked()
    expect(screen.getByText('Parent match')).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )
    expect(screen.getByText('Missing tag')).toBeVisible()
    expect(screen.getByText('Below rating')).toBeVisible()
    expect(screen.getByText('Unrated')).toBeVisible()
  })

  it('writes applied filters and sort order to the URL but not drawer edits', async () => {
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Suppe', {
        category: '2',
        rating: 2,
        tags: ['vegan'],
      }),
    ]
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    renderListPage()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'Titel (Z-A)' }),
    )
    expect(mocks.searchChanges).toEqual([{ sort: 'title-desc' }])

    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Suppen' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'vegan' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Suppen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(mocks.searchChanges).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Suppen' }))
    await userEvent.click(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )
    expect(mocks.searchChanges.at(-1)).toEqual({
      category: ['2'],
      rating: 4,
      sort: 'title-desc',
    })

    await userEvent.click(
      screen.getByRole('button', { name: 'Suche und Filter zurücksetzen' }),
    )
    expect(mocks.searchChanges.at(-1)).toEqual({ sort: 'title-desc' })
    expect(screen.getByText('Suppe')).toBeVisible()
  })

  it('restores filters and sort order from the URL', async () => {
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Alpha', {
        category: '2',
        rating: 5,
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'Beta', {
        category: '2',
        rating: 4,
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000003', 'Gamma', {
        category: '1',
        rating: 5,
      }),
    ]
    renderListPage('', { category: ['2'], rating: 4, sort: 'title-desc' })

    const tiles = screen.getAllByRole('listitem')
    expect(tiles).toHaveLength(2)
    expect(within(tiles[0]).getByText('Beta')).toBeVisible()
    expect(within(tiles[1]).getByText('Alpha')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Filter (2)' })).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Filter (2)' }))
    expect(screen.getByRole('checkbox', { name: 'Suppen' })).toBeChecked()
    expect(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    ).toBeChecked()
    expect(mocks.searchChanges).toEqual([])
  })

  it('keeps an applied tag from the URL that no recipe has', async () => {
    renderListPage('', { tag: ['unbekannt'] })

    expect(
      screen.getByRole('heading', {
        name: 'Keine passenden Rezepte gefunden.',
      }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Filter (1)' })).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Filter (1)' }))
    expect(screen.getByRole('checkbox', { name: 'unbekannt' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).not.toBeChecked()
  })

  it('searches recipes while typing and combines the search with filters and sorting', async () => {
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Käsespätzle', {
        category: '1',
        ingredients: [{ name: 'Bergkäse', amount: null, unit: null }],
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'Käsekuchen', {
        category: '6',
        preparations: '<p>Mit Zwiebeln servieren</p>',
      }),
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000003',
        'Zwiebelsuppe',
        {
          category: '2',
          tags: ['käse'],
        },
      ),
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000004',
        'Tomatensalat',
        {
          category: '3',
        },
      ),
    ]
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    renderListPage()
    const searchField = screen.getByRole('searchbox', {
      name: 'Rezepte durchsuchen',
    })
    expect(
      screen.queryByRole('button', { name: 'Suche leeren' }),
    ).not.toBeInTheDocument()

    await userEvent.type(searchField, 'KASE')
    expect(screen.getByText('Käsespätzle')).toBeVisible()
    expect(screen.getByText('Käsekuchen')).toBeVisible()
    expect(screen.getByText('Zwiebelsuppe')).toBeVisible()
    expect(screen.queryByText('Tomatensalat')).not.toBeInTheDocument()
    expect(mocks.searchChanges.at(-1)).toEqual({ q: 'KASE' })
    expect(mocks.replacedSearchChanges).toBe(mocks.searchChanges.length)

    await userEvent.type(searchField, ' zwiebel')
    expect(screen.getByText('Zwiebelsuppe')).toBeVisible()
    expect(screen.queryByText('Käsekuchen')).not.toBeInTheDocument()
    expect(screen.queryByText('Käsespätzle')).not.toBeInTheDocument()

    await userEvent.clear(searchField)
    await userEvent.type(searchField, 'käse')
    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'Titel (Z-A)' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Weitere anzeigen' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Kuchen' }))
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Hauptgerichte' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )
    expect(mocks.searchChanges.at(-1)).toEqual({
      category: ['6', '1'],
      q: 'käse',
      sort: 'title-desc',
    })
    expect(screen.getByRole('button', { name: 'Filter (2)' })).toBeVisible()
    const tiles = screen.getAllByRole('listitem')
    expect(tiles).toHaveLength(2)
    expect(within(tiles[0]).getByText('Käsespätzle')).toBeVisible()
    expect(within(tiles[1]).getByText('Käsekuchen')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Suche leeren' }))
    expect(searchField).toHaveValue('')
    expect(mocks.searchChanges.at(-1)).toEqual({
      category: ['6', '1'],
      sort: 'title-desc',
    })
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Filter (2)' })).toBeVisible()
  })

  it('keeps typed text while the URL catches up and follows external URL changes', async () => {
    renderListPage()
    const searchField = screen.getByRole('searchbox', {
      name: 'Rezepte durchsuchen',
    })

    mocks.deferSearchChanges = true
    await userEvent.type(searchField, 'suppe')
    act(() => mocks.deferredSearchChanges.shift()?.())
    act(() => mocks.deferredSearchChanges.shift()?.())
    expect(searchField).toHaveValue('suppe')
    act(() => mocks.deferredSearchChanges.forEach((apply) => apply()))
    expect(searchField).toHaveValue('suppe')
    mocks.deferSearchChanges = false

    act(() => mocks.navigateExternally({ q: 'vegan' }))
    expect(searchField).toHaveValue('vegan')
    act(() => mocks.navigateExternally({}))
    expect(searchField).toHaveValue('')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('resets search and filters from the no-match state but keeps the sort order', async () => {
    renderListPage('', { sort: 'title-desc', tag: ['vegan'] })

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Rezepte durchsuchen' }),
      'nichts',
    )
    expect(
      screen.getByRole('heading', {
        name: 'Keine passenden Rezepte gefunden.',
      }),
    ).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: 'Suche und Filter zurücksetzen' }),
    )
    expect(mocks.searchChanges.at(-1)).toEqual({ sort: 'title-desc' })
    expect(
      screen.getByRole('searchbox', { name: 'Rezepte durchsuchen' }),
    ).toHaveValue('')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Filter' })).toBeVisible()
  })

  it('pre-fills the search from the URL and searches stale recipes during a synchronization failure', () => {
    mocks.syncStatus = { failed: true, synced: true }
    mocks.recipes = [
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000001',
        'Käsespätzle',
        {},
      ),
      recipeWithDetails(
        'a0000000-0000-4000-8000-000000000002',
        'Tomatensalat',
        {},
      ),
    ]
    renderListPage('', { q: 'kase' })

    expect(
      screen.getByRole('searchbox', { name: 'Rezepte durchsuchen' }),
    ).toHaveValue('kase')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Rezepte werden gerade nicht synchronisiert.',
    )
    expect(screen.getByText('Käsespätzle')).toBeVisible()
    expect(screen.queryByText('Tomatensalat')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter' })).toBeVisible()
  })

  it('applies filter drafts together and resets them without changing applied filters', async () => {
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Filtered', {
        category: '10',
        tags: ['vegan'],
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'Other', {
        category: '1',
        tags: ['vegan'],
      }),
    ]

    renderListPage()

    expect(screen.getByRole('button', { name: 'Filter' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(
      screen.queryByRole('button', { name: 'Filter zurücksetzen' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('dialog', { name: 'Filter' }),
    ).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Weitere anzeigen' }),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sonstiges' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'vegan' }))

    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Other')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )

    expect(screen.getByRole('button', { name: 'Filter (2)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.getByText('Filtered')).toBeVisible()
    expect(screen.queryByText('Other')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filter (2)' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )

    expect(
      screen.getByRole('button', { name: 'Filter (2)', hidden: true }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.queryByRole('button', { name: 'Filter zurücksetzen' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Sonstiges' }),
    ).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).not.toBeChecked()
    expect(screen.getByText('Filtered')).toBeVisible()
    expect(screen.queryByText('Other')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Filter (2)' }))

    expect(screen.getByRole('checkbox', { name: 'Sonstiges' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).toBeChecked()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )

    expect(screen.getByRole('button', { name: 'Filter' })).toBeVisible()
    expect(screen.getByText('Filtered')).toBeVisible()
    expect(screen.getByText('Other')).toBeVisible()
  })

  it.each(['cancel', 'close', 'escape', 'backdrop'] as const)(
    'discards filter drafts on %s dismissal',
    async (dismissal) => {
      renderListPage()
      await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
      await userEvent.click(
        screen.getByRole('radio', { name: '4 Sterne oder höher' }),
      )

      if (dismissal === 'cancel') {
        await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
      } else if (dismissal === 'close') {
        await userEvent.click(screen.getByRole('button', { name: 'Schließen' }))
      } else if (dismissal === 'escape') {
        await userEvent.keyboard('{Escape}')
      } else {
        const backdrop = document.querySelector(
          '[data-scope="dialog"][data-part="backdrop"]',
        )
        if (!backdrop) throw new Error('Drawer backdrop is unavailable')
        expect(backdrop).toHaveStyle({ pointerEvents: 'auto' })
        fireEvent.pointerDown(backdrop)
        fireEvent.pointerUp(backdrop)
        fireEvent.click(backdrop)
      }

      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: 'Filter' }),
        ).not.toBeInTheDocument(),
      )
      await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
      expect(
        screen.getByRole('radio', { name: '4 Sterne oder höher' }),
      ).not.toBeChecked()
      expect(
        screen.getByRole('button', { name: 'Filter', hidden: true }),
      ).toBeVisible()
    },
  )

  it('shows selected options beyond the first five and expands long tag lists', async () => {
    mocks.recipes = Array.from({ length: 7 }, (_, index) =>
      recipeWithDetails(
        `a0000000-0000-4000-8000-00000000000${index + 1}`,
        `Recipe ${index + 1}`,
        { tags: [`tag-${index + 1}`] },
      ),
    )

    renderListPage()
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))

    const categoryGroup = screen.getByRole('group', { name: 'Kategorie' })
    await userEvent.click(
      within(categoryGroup).getByRole('button', { name: 'Weitere anzeigen' }),
    )
    await userEvent.click(
      within(categoryGroup).getByRole('checkbox', { name: 'Sonstiges' }),
    )
    await userEvent.click(
      within(categoryGroup).getByRole('button', { name: 'Weniger anzeigen' }),
    )
    expect(
      within(categoryGroup).getByRole('checkbox', { name: 'Sonstiges' }),
    ).toBeChecked()
    expect(
      within(categoryGroup).queryByRole('checkbox', { name: 'Salate' }),
    ).toBeInTheDocument()
    expect(
      within(categoryGroup).queryByRole('checkbox', { name: 'Kuchen' }),
    ).not.toBeInTheDocument()

    const tagGroup = screen.getByRole('group', { name: 'Tags' })
    expect(within(tagGroup).getAllByRole('checkbox')).toHaveLength(5)
    expect(
      within(tagGroup).getByRole('checkbox', { name: 'tag-1' }),
    ).toBeVisible()
    expect(
      within(tagGroup).getByRole('checkbox', { name: 'tag-5' }),
    ).toBeVisible()
    expect(
      within(tagGroup).queryByRole('checkbox', { name: 'tag-6' }),
    ).not.toBeInTheDocument()

    await userEvent.click(
      within(tagGroup).getByRole('button', { name: 'Weitere anzeigen' }),
    )
    expect(
      within(tagGroup).getByRole('checkbox', { name: 'tag-7' }),
    ).toBeVisible()
    await userEvent.click(
      within(tagGroup).getByRole('checkbox', { name: 'tag-7' }),
    )
    await userEvent.click(
      within(tagGroup).getByRole('button', { name: 'Weniger anzeigen' }),
    )
    expect(
      within(tagGroup).getByRole('checkbox', { name: 'tag-7' }),
    ).toBeChecked()
    expect(
      within(tagGroup).queryByRole('checkbox', { name: 'tag-6' }),
    ).not.toBeInTheDocument()
  })

  it('does not offer expansion when the tag group has exactly five options', async () => {
    mocks.recipes = Array.from({ length: 5 }, (_, index) =>
      recipeWithDetails(
        `a0000000-0000-4000-8000-00000000000${index + 1}`,
        `Recipe ${index + 1}`,
        { tags: [`tag-${index + 1}`] },
      ),
    )

    renderListPage()
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))

    const tagGroup = screen.getByRole('group', { name: 'Tags' })
    expect(within(tagGroup).getAllByRole('checkbox')).toHaveLength(5)
    expect(
      within(tagGroup).queryByRole('button', { name: 'Weitere anzeigen' }),
    ).not.toBeInTheDocument()
  })

  it('keeps selected synchronized tags available after the recipe list changes', async () => {
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Tagged', {
        tags: ['old-tag'],
      }),
    ]

    renderListPage()
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'old-tag' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter anwenden' }),
    )

    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'New tag', {
        tags: ['new-tag'],
      }),
    ]
    await userEvent.click(screen.getByRole('button', { name: 'Filter (1)' }))

    expect(screen.getByRole('checkbox', { name: 'old-tag' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'new-tag' })).toBeVisible()
  })

  it('keeps drawer footer actions visible outside the scrolling filter body', async () => {
    renderListPage()
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))

    const dialog = screen.getByRole('dialog', { name: 'Filter' })
    const footer = within(dialog)
      .getByRole('button', { name: 'Abbrechen' })
      .closest('.chakra-drawer__footer')
    const body = footer?.previousElementSibling
    expect(footer).toBeVisible()
    expect(body).toBeVisible()
    expect(body).toHaveStyle({ overflowY: 'auto' })
    expect(
      within(dialog).getByRole('button', { name: 'Abbrechen' }),
    ).toBeVisible()
    expect(
      within(dialog).getByRole('button', { name: 'Filter anwenden' }),
    ).toBeVisible()
  })

  it('sorts titles and ratings in both directions with unrated recipes last', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Carrot', {
        rating: 5,
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'Apple', {
        rating: null,
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000003', 'Banana', {
        rating: 2,
      }),
    ]

    renderListPage()

    const recipes = screen.getAllByRole('listitem')
    expect(within(recipes[0]).getByText('Apple')).toBeVisible()
    expect(within(recipes[1]).getByText('Banana')).toBeVisible()
    expect(within(recipes[2]).getByText('Carrot')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    expect(
      screen.getByRole('menuitemradio', { name: 'Titel (A-Z)' }),
    ).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'Titel (Z-A)' }),
    )
    let sortedRecipes = screen.getAllByRole('listitem')
    expect(within(sortedRecipes[0]).getByText('Carrot')).toBeVisible()
    expect(within(sortedRecipes[1]).getByText('Banana')).toBeVisible()
    expect(within(sortedRecipes[2]).getByText('Apple')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', {
        name: 'Bewertung (höchste zuerst)',
      }),
    )

    const ratedRecipes = screen.getAllByRole('listitem')
    expect(within(ratedRecipes[0]).getByText('Carrot')).toBeVisible()
    expect(within(ratedRecipes[1]).getByText('Banana')).toBeVisible()
    expect(within(ratedRecipes[2]).getByText('Apple')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    expect(
      screen.getByRole('menuitemradio', {
        name: 'Bewertung (höchste zuerst)',
      }),
    ).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(
      screen.getByRole('menuitemradio', {
        name: 'Bewertung (niedrigste zuerst)',
      }),
    )
    sortedRecipes = screen.getAllByRole('listitem')
    expect(within(sortedRecipes[0]).getByText('Banana')).toBeVisible()
    expect(within(sortedRecipes[1]).getByText('Carrot')).toBeVisible()
    expect(within(sortedRecipes[2]).getByText('Apple')).toBeVisible()
  })

  it('sorts categories and difficulties in both directions with missing values last', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    mocks.recipes = [
      recipeWithDetails('a0000000-0000-4000-8000-000000000001', 'Zulu', {
        category: '2',
        difficulty: 'hard',
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000002', 'Beta', {
        category: '1',
        difficulty: 'easy',
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000003', 'Alpha', {
        category: '1',
        difficulty: 'easy',
      }),
      recipeWithDetails('a0000000-0000-4000-8000-000000000004', 'Missing', {
        category: null,
        difficulty: null,
      }),
    ]

    renderListPage()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'Kategorie (A-Z)' }),
    )
    let sortedRecipes = screen.getAllByRole('listitem')
    expect(within(sortedRecipes[0]).getByText('Alpha')).toBeVisible()
    expect(within(sortedRecipes[1]).getByText('Beta')).toBeVisible()
    expect(within(sortedRecipes[2]).getByText('Zulu')).toBeVisible()
    expect(within(sortedRecipes[3]).getByText('Missing')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'Kategorie (Z-A)' }),
    )
    sortedRecipes = screen.getAllByRole('listitem')
    expect(within(sortedRecipes[0]).getByText('Zulu')).toBeVisible()
    expect(within(sortedRecipes[1]).getByText('Alpha')).toBeVisible()
    expect(within(sortedRecipes[2]).getByText('Beta')).toBeVisible()
    expect(within(sortedRecipes[3]).getByText('Missing')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', {
        name: 'Schwierigkeit (leicht zuerst)',
      }),
    )
    sortedRecipes = screen.getAllByRole('listitem')
    expect(within(sortedRecipes[0]).getByText('Alpha')).toBeVisible()
    expect(within(sortedRecipes[1]).getByText('Beta')).toBeVisible()
    expect(within(sortedRecipes[2]).getByText('Zulu')).toBeVisible()
    expect(within(sortedRecipes[3]).getByText('Missing')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Sortieren' }))
    await userEvent.click(
      screen.getByRole('menuitemradio', {
        name: 'Schwierigkeit (schwer zuerst)',
      }),
    )
    sortedRecipes = screen.getAllByRole('listitem')
    expect(within(sortedRecipes[0]).getByText('Zulu')).toBeVisible()
    expect(within(sortedRecipes[1]).getByText('Alpha')).toBeVisible()
    expect(within(sortedRecipes[2]).getByText('Beta')).toBeVisible()
    expect(within(sortedRecipes[3]).getByText('Missing')).toBeVisible()
  })

  it('places recipe creation after the overview controls and clears feedback on click', async () => {
    renderListPage('Previous save feedback')

    const createLink = screen.getByRole('link', { name: 'Rezept anlegen' })
    const searchField = screen.getByRole('searchbox', {
      name: 'Rezepte durchsuchen',
    })
    const sortButton = screen.getByRole('button', { name: 'Sortieren' })
    const filterButton = screen.getByRole('button', { name: 'Filter' })
    const toolbar = createLink.parentElement
    const searchArea = [...(toolbar?.children ?? [])].find((child) =>
      child.contains(searchField),
    )
    expect(createLink).toHaveAttribute('href', '/new')
    expect(searchArea?.nextElementSibling).toBe(sortButton.parentElement)
    expect(sortButton.parentElement?.nextElementSibling).toBe(
      filterButton.parentElement,
    )
    expect(filterButton.parentElement?.nextElementSibling).toBe(createLink)
    expect(toolbar?.lastElementChild).toBe(createLink)
    expect(filterButton.parentElement).toHaveStyle({
      justifyContent: 'flex-end',
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Previous save feedback',
    )
    await userEvent.click(filterButton)
    await userEvent.click(screen.getByRole('checkbox', { name: 'vegan' }))
    const filterRegion = screen.getByRole('dialog', { name: 'Filter' })
    expect(
      within(filterRegion).getByRole('button', { name: 'Filter zurücksetzen' }),
    ).toBeVisible()
    await userEvent.click(
      within(filterRegion).getByRole('button', { name: 'Filter anwenden' }),
    )
    expect(screen.getByRole('button', { name: 'Filter (1)' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Filter (1)' }))
    expect(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    expect(
      screen.getByRole('button', { name: 'Filter (1)', hidden: true }),
    ).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.getByRole('button', { name: 'Filter (1)' })).toBeVisible()
    expect(toolbar?.lastElementChild).toBe(createLink)
    createLink.addEventListener('click', (event) => event.preventDefault(), {
      once: true,
    })
    await userEvent.click(createLink)
    expect(mocks.setFeedback).toHaveBeenCalledWith('')
  })

  it.each([
    [
      'loading',
      () => {
        mocks.isLoading = true
      },
    ],
    [
      'recipe load errors',
      () => {
        mocks.isError = true
      },
    ],
    [
      'synchronization errors',
      () => {
        mocks.syncStatus = { failed: true, synced: true }
      },
    ],
  ] as const)('disables recipe creation during %s', (_state, configure) => {
    configure()
    renderListPage()

    expect(
      screen.getByRole('link', { name: 'Rezept anlegen' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  it('links each entire tile to its recipe even when names match', async () => {
    renderListPage()
    const links = screen.getAllByRole('link', { name: 'Suppe' })
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute('href', `/${mocks.recipes[0].id}`)
    expect(links[1]).toHaveAttribute('href', `/${mocks.recipes[1].id}`)
    for (
      let attempt = 0;
      attempt < 30 && document.activeElement !== links[0];
      attempt++
    ) {
      await userEvent.tab()
    }
    expect(links[0]).toHaveFocus()
    expect(links[0]).toContainElement(screen.getAllByText('Suppe')[0])
  })

  it('shows all saved details and sanitizes formatted preparation', async () => {
    mocks.recipes[0] = {
      ...mocks.recipes[0],
      subtitle: 'Lecker',
      category: '11',
      tags: ['vegan', 'schnell'],
      rating: 4,
      difficulty: 'easy',
      servings: '4 Personen',
      preparationTime: '10 Min',
      cookingTime: '20 Min',
      restTime: '1 Stunde',
      ingredients: [
        { amount: '2', unit: '7', name: 'Salz' },
        { amount: null, unit: null, name: 'Wasser' },
      ],
      preparations:
        '<p><strong>Mischen</strong></p><ul><li>Kochen</li></ul><img src=x onerror=alert(1)><script>alert(1)</script>',
      source: 'Kochbuch',
      hasImage: true,
    }
    renderViewPage()
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    for (const text of [
      'Lecker',
      'Dips',
      'vegan',
      'schnell',
      'Vorbereitungszeit: 10 Min',
      'Back- / Kochzeit: 20 Min',
      'Ruhezeit: 1 Stunde',
      'Quelle: Kochbuch',
    ])
      expect(screen.getByText(text)).toBeVisible()
    expect(screen.getByText('vegan').tagName).toBe('SPAN')
    expect(screen.getByText('schnell').tagName).toBe('SPAN')
    expect(screen.queryByText('Tags:')).not.toBeInTheDocument()
    const servings = screen.getByText('(4 Personen)')
    expect(servings).toHaveStyle({
      fontWeight: 'var(--chakra-font-weights-normal)',
    })
    const category = screen.getByText('Dips')
    const tags = screen.getByText('vegan').parentElement
    expect(category.parentElement).toBe(
      screen.getByRole('heading', { name: 'Suppe' }).parentElement,
    )
    expect(category.nextElementSibling).toBe(tags)
    expect(screen.getByText('vegan').nextElementSibling).toBe(
      screen.getByText('schnell'),
    )
    expect(tags).toHaveStyle({ flexWrap: 'wrap' })
    const ingredients = screen.getByRole('heading', {
      name: 'Zutaten (4 Personen)',
    }).parentElement
    if (!ingredients) throw new Error('Ingredients section missing')
    expect(
      within(ingredients)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['2 g Salz', 'Wasser'])
    expect(screen.getByText('Mischen').tagName).toBe('STRONG')
    expect(screen.getByText('Kochen').closest('ul')).toBeInTheDocument()
    expect(document.querySelector('script')).not.toBeInTheDocument()
    const stars = screen.getByRole('img', {
      name: 'Bewertung: 4 von 5 Sternen',
    })
    expect(screen.queryByText('Bewertung:')).not.toBeInTheDocument()
    expect(screen.queryByText('Kategorie: Dips')).not.toBeInTheDocument()
    expect(stars.querySelectorAll('svg[fill="currentColor"]')).toHaveLength(4)
    expect(stars.querySelectorAll('svg[fill="none"]')).toHaveLength(1)
    expect(screen.getByText('Einfach')).toBeVisible()
    expect(
      getComputedStyle(screen.getByText('Einfach')).getPropertyValue(
        '--chakra-colors-color-palette-subtle',
      ),
    ).toBe('var(--chakra-colors-green-subtle)')
    expect(
      screen.getByRole('link', { name: 'Zurück zu den Rezepten' }),
    ).toHaveAttribute('href', '/')
    const image = screen.getByRole('img', { name: 'Suppe' })
    expect(image).toHaveAttribute(
      'src',
      `/api/recipe-image?id=${mocks.recipes[0].id}&revision=1`,
    )
    const imageSection = image.parentElement
    const metadata = stars.parentElement
    expect(imageSection).toContainElement(metadata)
    expect(metadata).toContainElement(screen.getByText('Einfach'))
    expect(metadata?.nextElementSibling).toBe(image)
    const detailsGrid = imageSection?.parentElement
    expect(detailsGrid).toContainElement(ingredients)
    expect(detailsGrid).not.toContainElement(
      screen.getByRole('heading', { name: 'Zubereitung' }),
    )
    const actions = screen.getByRole('link', {
      name: 'Zurück zu den Rezepten',
    }).parentElement
    expect(actions).toContainElement(
      screen.getByRole('link', { name: 'Bearbeiten' }),
    )
    const backLink = screen.getByRole('link', {
      name: 'Zurück zu den Rezepten',
    })
    const separator = backLink.previousElementSibling
    expect(separator).toHaveAttribute('role', 'separator')
    expect(separator).toHaveAttribute('aria-hidden', 'true')
    const splitButton = backLink.nextElementSibling
    expect(splitButton).not.toHaveAttribute('role', 'separator')
    expect(splitButton).toContainElement(
      screen.getByRole('link', { name: 'Bearbeiten' }),
    )
    expect(splitButton).toContainElement(
      screen.getByRole('button', { name: 'Weitere Aktionen' }),
    )
    expect(screen.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute(
      'data-first',
    )
    expect(
      screen.getByRole('button', { name: 'Weitere Aktionen' }),
    ).toHaveAttribute('data-last')
    for (const name of ['Drucken / PDF', 'Löschen'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  })

  it('shows a placeholder and positions available metadata above it', async () => {
    mocks.recipes[0] = {
      ...mocks.recipes[0],
      hasImage: false,
      rating: 3,
      difficulty: 'hard',
    }
    renderViewPage()
    const placeholder = await screen.findByRole('img', {
      name: 'Suppe: kein Bild',
    })
    const stars = screen.getByRole('img', {
      name: 'Bewertung: 3 von 5 Sternen',
    })
    expect(placeholder).toContainHTML('<svg')
    expect(stars.parentElement?.nextElementSibling).toBe(placeholder)
    expect(stars.parentElement).toContainElement(screen.getByText('Schwer'))
    expect(screen.getByText('vegan')).toBeVisible()
  })

  it('shows tags near the title without a category', async () => {
    mocks.recipes[0] = { ...mocks.recipes[0], category: null }
    renderViewPage()
    const title = await screen.findByRole('heading', { name: 'Suppe' })
    const tag = screen.getByText('vegan')
    expect(tag).toBeVisible()
    expect(tag.parentElement?.parentElement).toBe(title.parentElement)
  })

  it('shows the category without tags', async () => {
    mocks.recipes[0] = { ...mocks.recipes[0], category: '11', tags: [] }
    renderViewPage()
    const category = await screen.findByText('Dips')
    expect(category).toBeVisible()
    expect(category.nextElementSibling).toBeNull()
  })

  it.each(['1 Blech', '12 Portionen', 'ca. 5 Gläser'])(
    'shows saved servings %s even without ingredients',
    async (servings) => {
      mocks.recipes[0] = { ...mocks.recipes[0], servings, ingredients: [] }
      renderViewPage()
      expect(
        await screen.findByRole('heading', { name: `Zutaten (${servings})` }),
      ).toBeVisible()
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
    },
  )

  it('shows ingredients without parentheses when servings are absent', async () => {
    mocks.recipes[0] = {
      ...mocks.recipes[0],
      ingredients: [{ amount: null, unit: null, name: 'Salz' }],
    }
    renderViewPage()
    expect(
      await screen.findByRole('heading', { name: 'Zutaten' }),
    ).toBeVisible()
  })

  it('omits empty tags and keeps a lone difficulty above the placeholder', async () => {
    mocks.recipes[0] = {
      ...mocks.recipes[0],
      category: null,
      tags: [],
      rating: null,
      difficulty: 'medium',
    }
    renderViewPage()
    const placeholder = await screen.findByRole('img', {
      name: 'Suppe: kein Bild',
    })
    const difficulty = screen.getByText('Mittel')
    expect(difficulty.parentElement?.nextElementSibling).toBe(placeholder)
    expect(screen.queryByText('Tags:')).not.toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('img', { name: /Bewertung:/ }),
    ).not.toBeInTheDocument()
  })

  it('shows edit feedback on the reading view', async () => {
    renderViewPage(mocks.recipes[0].id, 'Rezept erfolgreich gespeichert.')
    const feedback = await screen.findByText('Rezept erfolgreich gespeichert.')
    expect(feedback).toHaveAttribute('role', 'status')
  })

  it.each([
    ['easy', 'Einfach', 'green'],
    ['medium', 'Mittel', 'yellow'],
    ['hard', 'Schwer', 'red'],
  ] as const)(
    'shows %s difficulty using the dashboard badge color',
    async (difficulty, label, palette) => {
      mocks.recipes[0] = { ...mocks.recipes[0], difficulty }
      renderViewPage()
      const badge = await screen.findByText(label)
      expect(
        getComputedStyle(badge).getPropertyValue(
          '--chakra-colors-color-palette-subtle',
        ),
      ).toBe(`var(--chakra-colors-${palette}-subtle)`)
    },
  )

  it('shows live changes and reports when a recipe is deleted elsewhere', async () => {
    const scope = createRecipeScope('test-session')
    const page = () => (
      <ChakraProvider value={defaultSystem}>
        <RecipeFeedbackContext.Provider
          value={{ message: '', setMessage: mocks.setFeedback }}
        >
          <RecipeViewPage recipeId={defaultRecipes[0].id} scope={scope} />
        </RecipeFeedbackContext.Provider>
      </ChakraProvider>
    )
    const rendered = render(page())
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    expect(screen.queryByText(/Quelle:/)).not.toBeInTheDocument()
    expect(screen.queryByText('Bewertung:')).not.toBeInTheDocument()
    expect(screen.queryByText('Einfach')).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Suppe' })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Suppe: kein Bild' })).toBeVisible()
    mocks.recipes = [{ ...mocks.recipes[0], name: 'Geändert' }]
    rendered.rerender(page())
    expect(screen.getByRole('heading', { name: 'Geändert' })).toBeVisible()
    mocks.recipes = []
    rendered.rerender(page())
    expect(screen.getByRole('alert')).toHaveTextContent('nicht mehr verfügbar')
    expect(
      screen.getByRole('link', { name: 'Zurück zu den Rezepten' }),
    ).toHaveAttribute('href', '/')
  })

  it('reports an inaccessible recipe without rendering collection data', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.load.mockRejectedValue(new Error('Not found'))
    renderViewPage()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Rezept konnte nicht geladen werden.',
    )
    expect(
      screen.queryByRole('heading', { name: 'Suppe' }),
    ).not.toBeInTheDocument()
  })

  it('ignores a delayed recipe response after the scope and recipe change', async () => {
    let resolveFirst: (() => void) | undefined
    mocks.load.mockImplementationOnce(
      () =>
        new Promise<Recipe>((resolve) => {
          resolveFirst = () => resolve(defaultRecipes[0])
        }),
    )
    const firstScope = createRecipeScope('first-session')
    const secondScope = createRecipeScope('second-session')
    const page = (id: string, scope: ReturnType<typeof createRecipeScope>) => (
      <ChakraProvider value={defaultSystem}>
        <RecipeFeedbackContext.Provider
          value={{ message: '', setMessage: mocks.setFeedback }}
        >
          <RecipeViewPage recipeId={id} scope={scope} />
        </RecipeFeedbackContext.Provider>
      </ChakraProvider>
    )
    const rendered = render(page(defaultRecipes[0].id, firstScope))
    mocks.recipes = [{ ...defaultRecipes[1], name: 'Anderes Rezept' }]
    rendered.rerender(page(defaultRecipes[1].id, secondScope))
    expect(
      await screen.findByRole('heading', { name: 'Anderes Rezept' }),
    ).toBeVisible()
    resolveFirst?.()
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Anderes Rezept' }),
      ).toBeVisible(),
    )
    expect(
      screen.queryByRole('heading', { name: 'Suppe' }),
    ).not.toBeInTheDocument()
  })

  it('hides the previous scope until the same recipe is verified again', async () => {
    const firstScope = createRecipeScope('first-session')
    const secondScope = createRecipeScope('second-session')
    let resolveSecond: (() => void) | undefined
    const page = (scope: ReturnType<typeof createRecipeScope>) => (
      <ChakraProvider value={defaultSystem}>
        <RecipeFeedbackContext.Provider
          value={{ message: '', setMessage: mocks.setFeedback }}
        >
          <RecipeViewPage recipeId={defaultRecipes[0].id} scope={scope} />
        </RecipeFeedbackContext.Provider>
      </ChakraProvider>
    )
    const rendered = render(page(firstScope))
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    mocks.load.mockImplementationOnce(
      () =>
        new Promise<Recipe>((resolve) => {
          resolveSecond = () => resolve(defaultRecipes[0])
        }),
    )
    rendered.rerender(page(secondScope))
    expect(
      screen.queryByRole('heading', { name: 'Suppe' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Rezept wird geladen …')).toBeVisible()
    resolveSecond?.()
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
  })

  it('shows a synchronized recipe immediately without another request', () => {
    mocks.syncStatus = { failed: false, synced: true }
    renderViewPage()

    expect(screen.getByRole('heading', { name: 'Suppe' })).toBeVisible()
    expect(screen.queryByText('Rezept wird geladen …')).not.toBeInTheDocument()
    expect(mocks.load).not.toHaveBeenCalled()
  })

  it('reports a recipe missing from the synchronized recipes as unavailable', () => {
    mocks.syncStatus = { failed: false, synced: true }
    const missingId = mocks.recipes[0].id
    mocks.recipes = []
    renderViewPage(missingId)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Das Rezept wurde gelöscht oder ist nicht mehr verfügbar.',
    )
    expect(screen.queryByText('Rezept wird geladen …')).not.toBeInTheDocument()
    expect(mocks.load).not.toHaveBeenCalled()
  })

  it('shows a spinner instead of the form while the edited recipe loads', async () => {
    let resolveLoad: (() => void) | undefined
    mocks.load.mockImplementationOnce(
      () =>
        new Promise<Recipe>((resolve) => {
          resolveLoad = () => resolve(defaultRecipes[0])
        }),
    )
    renderEditorPage(defaultRecipes[0].id)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Rezept wird geladen …',
    )
    expect(
      screen.queryByRole('textbox', { name: /Rezeptname/ }),
    ).not.toBeInTheDocument()
    resolveLoad?.()
    expect(
      await screen.findByRole('textbox', { name: /Rezeptname/ }),
    ).toBeVisible()
    expect(screen.queryByText('Rezept wird geladen …')).not.toBeInTheDocument()
  })

  it('verifies a directly opened recipe before the first synchronization', async () => {
    let resolveLoad: (() => void) | undefined
    mocks.load.mockImplementationOnce(
      () =>
        new Promise<Recipe>((resolve) => {
          resolveLoad = () => resolve(defaultRecipes[0])
        }),
    )
    renderViewPage()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Rezept wird geladen …',
    )
    expect(
      screen.getByRole('link', { name: 'Zurück zu den Rezepten' }),
    ).toBeVisible()
    expect(mocks.load).toHaveBeenCalledWith(defaultRecipes[0].id)
    resolveLoad?.()
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
  })

  it('reports an initial synchronization failure instead of showing the recipe', () => {
    mocks.syncStatus = { failed: true, synced: false }
    renderViewPage()
    expect(
      screen.getByText('Das Rezept kann nicht geladen werden.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Suppe' }),
    ).not.toBeInTheDocument()
  })

  it('shows a synchronized recipe with a stale warning during a stream failure', async () => {
    mocks.syncStatus = { failed: true, synced: true }
    mocks.load.mockRejectedValue(new Error('Request failed'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderViewPage()

    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    expect(
      screen.getByText('Dieses Rezept ist möglicherweise nicht aktuell.'),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    // Preloading only fetches the editor's code; the link stays blocked.
    expect(screen.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute(
      'data-preload',
      'render',
    )
    expect(
      screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
    ).toBeDisabled()
    const menu = await openRecipeActions()
    expect(
      within(menu).getByRole('menuitem', { name: 'Löschen' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(
      within(menu).getByRole('menuitem', { name: 'Drucken / PDF' }),
    ).not.toHaveAttribute('aria-disabled')
    await userEvent.click(
      within(menu).getByRole('menuitem', { name: 'Löschen' }),
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('reports a missing recipe during a stream failure without claiming deletion', () => {
    mocks.syncStatus = { failed: true, synced: true }
    const missingId = mocks.recipes[0].id
    mocks.recipes = []
    mocks.load.mockRejectedValue(new Error('Request failed'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderViewPage(missingId)

    expect(
      screen.getByText('Das Rezept kann nicht geladen werden.'),
    ).toBeVisible()
    expect(
      screen.queryByText(
        'Das Rezept wurde gelöscht oder ist nicht mehr verfügbar.',
      ),
    ).not.toBeInTheDocument()
  })

  it('clears the stale warning automatically when synchronization recovers', async () => {
    mocks.syncStatus = { failed: true, synced: true }
    renderViewPage()
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    expect(
      screen.getByText('Dieses Rezept ist möglicherweise nicht aktuell.'),
    ).toBeVisible()

    act(() => setSyncStatus({ failed: false, synced: true }))

    expect(
      screen.queryByText('Dieses Rezept ist möglicherweise nicht aktuell.'),
    ).not.toBeInTheDocument()
    const menu = await openRecipeActions()
    expect(
      within(menu).getByRole('menuitem', { name: 'Löschen' }),
    ).not.toHaveAttribute('aria-disabled')
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
      ).toBeEnabled(),
    )
  })

  it('offers a retry when a recipe request fails without a stream failure', async () => {
    mocks.load.mockRejectedValueOnce(new Error('Request failed'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderViewPage()

    expect(
      await screen.findByText('Das Rezept konnte nicht geladen werden.'),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
  })

  it('confirms deletion of only the selected recipe when names are identical', async () => {
    mocks.delete.mockReturnValue({
      isPersisted: { promise: Promise.resolve() },
    })
    renderViewPage(mocks.recipes[1].id)
    expect(
      await screen.findByRole('link', { name: 'Bearbeiten' }),
    ).toHaveAttribute('href', `/${mocks.recipes[1].id}/edit`)
    await selectRecipeAction('Löschen')
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Suppe')
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: 'Abbrechen' }),
      ).toHaveFocus(),
    )
    expect(mocks.delete).not.toHaveBeenCalled()
    await userEvent.click(
      within(dialog).getByRole('button', {
        name: 'Rezept endgültig löschen',
      }),
    )
    await waitFor(() =>
      expect(mocks.delete).toHaveBeenCalledWith(mocks.recipes[1].id),
    )
    expect(mocks.navigate).toHaveBeenCalledWith({ to: '/', search: {} })
  })

  it('does not delete a recipe when its confirmation is cancelled', async () => {
    renderViewPage()
    await selectRecipeAction('Löschen')
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Abbrechen' }),
    )
    await waitFor(() => expect(dialog).toHaveAttribute('data-state', 'closed'))
    expect(mocks.delete).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Weitere Aktionen' }),
      ).toHaveFocus(),
    )
  })

  it('shows an error when a confirmed recipe deletion fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.delete.mockImplementation(() => ({
      isPersisted: { promise: Promise.reject(new Error('Deletion failed')) },
    }))
    renderViewPage()
    await selectRecipeAction('Löschen')
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(
      within(dialog).getByRole('button', {
        name: 'Rezept endgültig löschen',
      }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Rezept konnte nicht gelöscht werden.',
    )
    expect(mocks.delete).toHaveBeenCalledWith(mocks.recipes[0].id)
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('creates a minimal recipe and returns to the list only after persistence', async () => {
    mocks.create.mockResolvedValue(undefined)
    renderEditorPage()
    await userEvent.type(
      screen.getByRole('textbox', { name: /Rezeptname/ }),
      'Suppe',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Suppe',
        rating: null,
        difficulty: null,
        ingredients: [],
      }),
      { action: 'keep' },
    )
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({ to: '/', search: {} }),
    )
    expect(mocks.setFeedback).toHaveBeenCalledWith(
      'Rezept erfolgreich gespeichert.',
    )
  })

  it('shows the loading state on the save button while saving', async () => {
    let finish: () => void = () => {}
    mocks.create.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    renderEditorPage()
    await userEvent.type(
      screen.getByRole('textbox', { name: /Rezeptname/ }),
      'Suppe',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    const saving = screen.getByRole('button', { name: 'Speichern …' })
    expect(saving).toHaveAttribute('data-loading')
    expect(saving).toBeDisabled()
    finish()
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({ to: '/', search: {} }),
    )
  })

  it('returns to the overview with the selections remembered for the session', async () => {
    mocks.delete.mockReturnValue({
      isPersisted: { promise: Promise.resolve() },
    })
    mocks.create.mockResolvedValue(undefined)
    const remembered = { tag: ['vegan'], sort: 'rating-desc' } as const
    const overviewSearch: { current: RecipeOverviewSearch } = { current: {} }

    // Each page creates its own recipe scope; only the session memory is shared.
    const list = renderListPage(
      '',
      { tag: ['vegan'], sort: 'rating-desc' },
      overviewSearch,
    )
    expect(overviewSearch.current).toEqual(remembered)
    list.unmount()

    const view = renderViewPage(mocks.recipes[1].id, '', overviewSearch)
    expect(
      await screen.findByRole('link', { name: 'Zurück zu den Rezepten' }),
    ).toHaveAttribute(
      'href',
      `/?${new URLSearchParams({ tag: '["vegan"]', sort: '"rating-desc"' }).toString()}`,
    )
    await selectRecipeAction('Löschen')
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Rezept endgültig löschen',
      }),
    )
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/',
        search: remembered,
      }),
    )
    view.unmount()

    mocks.navigate.mockClear()
    const cancelled = renderEditorPage(undefined, null, overviewSearch)
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: '/',
      search: remembered,
    })
    cancelled.unmount()

    mocks.navigate.mockClear()
    renderEditorPage(undefined, null, overviewSearch)
    await userEvent.type(
      screen.getByRole('textbox', { name: /Rezeptname/ }),
      'Neu',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/',
        search: remembered,
      }),
    )
  })

  it('returns to the reading view after saving or cancelling an edit', async () => {
    mocks.update.mockResolvedValue(undefined)
    const first = renderEditorPage(mocks.recipes[0].id)
    await screen.findByRole('textbox', { name: /Rezeptname/ })
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/$id',
        params: { id: mocks.recipes[0].id },
      }),
    )
    expect(mocks.setFeedback).toHaveBeenCalledWith(
      'Rezept erfolgreich gespeichert.',
    )
    first.unmount()
    mocks.navigate.mockClear()
    renderEditorPage(mocks.recipes[1].id)
    await screen.findByRole('textbox', { name: /Rezeptname/ })
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: '/$id',
      params: { id: mocks.recipes[1].id },
    })
  })

  it('asks once before discarding an edited recipe', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderEditorPage(mocks.recipes[0].id)
    const name = await screen.findByRole('textbox', { name: /Rezeptname/ })
    await userEvent.type(name, ' geändert')
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(mocks.navigate).not.toHaveBeenCalled()
    expect(name).toHaveValue('Suppe geändert')
    confirm.mockReturnValue(true)
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: '/$id',
      params: { id: mocks.recipes[0].id },
    })
    const options = mocks.blocker.mock.lastCall?.[0]
    expect(options.shouldBlockFn()).toBe(false)
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('bases an edit on the freshly loaded revision even when the session is synchronized', async () => {
    mocks.syncStatus = { failed: false, synced: true }
    mocks.load.mockResolvedValueOnce({ ...mocks.recipes[0], revision: 3 })
    mocks.update.mockResolvedValue(undefined)
    renderEditorPage(mocks.recipes[0].id)

    const name = await screen.findByRole('textbox', { name: /Rezeptname/ })
    expect(mocks.load).toHaveBeenCalledWith(mocks.recipes[0].id)
    await userEvent.clear(name)
    await userEvent.type(name, 'Aktuelle Suppe')
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Aktuelle Suppe' }),
      3,
      { action: 'keep' },
    )
  })

  it('reopens the saved recipe at its current revision for a second edit', async () => {
    const cache: { current: RecipeDraft | null } = { current: null }
    let stored = { ...mocks.recipes[0] }
    mocks.load.mockImplementation(() => Promise.resolve({ ...stored }))
    mocks.update.mockImplementation(
      (recipe: Recipe, expectedRevision: number) => {
        if (expectedRevision !== stored.revision)
          return Promise.reject(
            new RecipeConflictError(
              'Das Rezept wurde zwischenzeitlich geändert.',
            ),
          )
        stored = { ...recipe, revision: expectedRevision + 1 }
        return Promise.resolve()
      },
    )
    const scope = createRecipeScope('test-session')
    const editor = () => (
      <ChakraProvider value={defaultSystem}>
        <RecipeDraftContext.Provider value={cache}>
          <RecipeFeedbackContext.Provider
            value={{ message: '', setMessage: mocks.setFeedback }}
          >
            <RecipeEditorPage recipeId={stored.id} scope={scope} />
          </RecipeFeedbackContext.Provider>
        </RecipeDraftContext.Provider>
      </ChakraProvider>
    )
    const app = render(editor())
    const name = await screen.findByRole('textbox', { name: /Rezeptname/ })
    await userEvent.clear(name)
    await userEvent.type(name, 'Erste Änderung')
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledTimes(1))

    app.rerender(<div>Rezeptliste</div>)
    app.rerender(editor())
    const reopenedName = await screen.findByRole('textbox', {
      name: /Rezeptname/,
    })
    expect(reopenedName).toHaveValue('Erste Änderung')
    await userEvent.clear(reopenedName)
    await userEvent.type(reopenedName, 'Zweite Änderung')
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledTimes(2))
    expect(mocks.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Zweite Änderung' }),
      2,
      { action: 'keep' },
    )
    expect(stored).toMatchObject({ name: 'Zweite Änderung', revision: 3 })
  })

  it('edits the selected recipe, clears the rating, reorders ingredients and reuses tags', async () => {
    mocks.update.mockResolvedValue(undefined)
    renderEditorPage(mocks.recipes[1].id)
    expect(
      await screen.findByRole('textbox', { name: /Rezeptname/ }),
    ).toHaveValue('Suppe')
    expect(document.querySelector('option[value="vegan"]')).toBeInTheDocument()
    const ratingGroup = screen.getByRole('radiogroup', { name: 'Bewertung' })
    const fourStarRating = within(ratingGroup).getByRole('radio', {
      name: /4/,
    })
    await userEvent.click(fourStarRating)
    expect(fourStarRating).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(
      screen.getByRole('button', { name: 'Bewertung entfernen' }),
    )
    const difficultyGroup = screen.getByRole('radiogroup', {
      name: 'Schwierigkeit',
    })
    expect(screen.getByText('Schwierigkeit')).toBeVisible()
    expect(
      within(difficultyGroup).queryByRole('radio', { name: 'Keine' }),
    ).not.toBeInTheDocument()
    const mediumDifficulty = within(difficultyGroup).getByRole('radio', {
      name: 'Mittel',
    })
    await userEvent.click(mediumDifficulty)
    expect(mediumDifficulty).toBeChecked()
    expect(
      screen.queryByRole('button', { name: 'Schwierigkeit entfernen' }),
    ).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Kategorie'), '11')
    await userEvent.type(
      screen.getByLabelText('Anzahl der Portionen'),
      '2–3 Personen',
    )
    await userEvent.type(screen.getByLabelText('Tags'), 'vegan')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByLabelText('Tags')).toHaveValue(''))
    expect(screen.getByLabelText('Tags')).toHaveFocus()
    await userEvent.type(screen.getByLabelText('Tags'), 'temporär')
    expect(screen.getByLabelText('Tags')).toHaveValue('temporär')
    await userEvent.keyboard('{Enter}')
    await userEvent.click(
      screen.getByRole('button', { name: 'Tag temporär entfernen' }),
    )
    const table = screen.getByRole('table', { name: 'Zutaten' })
    expect(table).toBeVisible()
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((heading) => heading.textContent),
    ).toEqual(['Menge', 'Einheit', 'Zutat', ''])
    expect(
      screen.queryByRole('button', { name: 'Zutat hinzufügen' }),
    ).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Zutat 1'), 'Salz')
    expect(screen.getByLabelText('Zutat 2')).toHaveValue('')
    await userEvent.type(screen.getByLabelText('Zutat 2'), 'Mehl')
    expect(screen.getByLabelText('Zutat 3')).toHaveValue('')
    await userEvent.type(screen.getByLabelText('Menge 2'), 'eine Tasse')
    await userEvent.selectOptions(screen.getByLabelText('Einheit 2'), '7')
    const rows = within(table).getAllByRole('row').slice(1)
    rows.forEach((row, index) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, index * 50, 500, 50),
      )
    })
    const row = screen.getByRole('row', { name: 'Zutat 2 verschieben' })
    row.focus()
    await userEvent.keyboard(' {ArrowUp} ')
    await waitFor(() =>
      expect(screen.getByLabelText('Zutat 1')).toHaveValue('Mehl'),
    )
    expect(
      screen.getByRole('row', { name: 'Zutat 1 verschieben' }),
    ).toHaveFocus()
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: mocks.recipes[1].id,
        category: '11',
        rating: null,
        difficulty: 'medium',
        servings: '2–3 Personen',
        tags: ['vegan'],
        ingredients: [
          { name: 'Mehl', amount: 'eine Tasse', unit: '7' },
          { name: 'Salz', amount: null, unit: null },
        ],
      }),
      2,
      { action: 'keep' },
    )
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/$id',
        params: { id: mocks.recipes[1].id },
      }),
    )
  })

  it('identifies an unnamed ingredient and allows removing it', async () => {
    mocks.create.mockResolvedValue(undefined)
    renderEditorPage()
    await userEvent.type(screen.getByLabelText(/Rezeptname/), 'Suppe')
    await userEvent.type(screen.getByLabelText('Menge 1'), '2')
    expect(screen.getByLabelText('Zutat 2')).toHaveValue('')
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(
      await screen.findByText('Zutat 1: Bitte eine Zutat eingeben.'),
    ).toBeInTheDocument()
    expect(mocks.create).not.toHaveBeenCalled()
    await userEvent.click(
      screen.getByRole('button', { name: 'Zutat 1 entfernen' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ ingredients: [] }),
      { action: 'keep' },
    )
  })

  it('does not mark an untouched empty ingredient row as an unsaved change', () => {
    const confirm = vi.spyOn(window, 'confirm')
    renderEditorPage()
    expect(screen.getByLabelText('Zutat 1')).toHaveValue('')
    const options = mocks.blocker.mock.lastCall?.[0]
    expect(options.shouldBlockFn()).toBe(false)
    expect(confirm).not.toHaveBeenCalled()
  })

  it('extends the empty ingredient field across the action column', async () => {
    renderEditorPage()
    const emptyInput = screen.getByLabelText('Zutat 1')
    const table = screen.getByRole('table', { name: 'Zutaten' })
    const emptyRow = within(table).getAllByRole('row')[1]
    expect(emptyInput.closest('td')).toHaveAttribute('colspan', '2')
    expect(within(emptyRow).getAllByRole('cell')).toHaveLength(3)

    await userEvent.type(emptyInput, 'Salz')
    expect(emptyInput).toHaveFocus()
    expect(emptyInput.closest('td')).toHaveAttribute('colspan', '1')
    expect(within(emptyRow).getAllByRole('cell')).toHaveLength(4)
    expect(
      within(emptyRow).getByRole('button', { name: 'Zutat 1 entfernen' }),
    ).toBeVisible()
    const nextInput = screen.getByLabelText('Zutat 2')
    const nextRow = within(table).getAllByRole('row')[2]
    expect(nextInput.closest('td')).toHaveAttribute('colspan', '2')
    expect(within(nextRow).getAllByRole('cell')).toHaveLength(3)
  })

  it('adds a row when selecting a unit after existing ingredients', async () => {
    mocks.load.mockResolvedValueOnce({
      ...mocks.recipes[0],
      ingredients: [{ name: 'Salz', amount: null, unit: null }],
    })
    mocks.update.mockResolvedValue(undefined)
    renderEditorPage(mocks.recipes[0].id)
    expect(await screen.findByLabelText('Zutat 1')).toHaveValue('Salz')
    await userEvent.selectOptions(screen.getByLabelText('Einheit 2'), '7')
    expect(screen.getByLabelText('Zutat 3')).toHaveValue('')
    await userEvent.type(screen.getByLabelText('Zutat 2'), 'Mehl')
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: [
          { name: 'Salz', amount: null, unit: null },
          { name: 'Mehl', amount: null, unit: '7' },
        ],
      }),
      1,
      { action: 'keep' },
    )
  })

  it('reorders ingredients by dragging a row with a touch pointer', async () => {
    mocks.load.mockResolvedValueOnce({
      ...mocks.recipes[0],
      ingredients: [
        { name: 'Salz', amount: '1', unit: null },
        { name: 'Mehl', amount: '2', unit: null },
        { name: 'Butter', amount: '3', unit: null },
      ],
    })
    mocks.update.mockResolvedValue(undefined)
    renderEditorPage(mocks.recipes[0].id)
    await screen.findByLabelText('Zutat 1')
    const table = screen.getByRole('table', { name: 'Zutaten' })
    within(table)
      .getAllByRole('row')
      .slice(1)
      .forEach((row, index) => {
        vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
          new DOMRect(0, index * 50, 500, 50),
        )
      })
    expect(
      screen.queryByRole('row', { name: 'Zutat 4 verschieben' }),
    ).not.toBeInTheDocument()
    const row = screen.getByRole('row', { name: 'Zutat 1 verschieben' })
    expect(
      screen.queryByRole('button', { name: 'Zutat 1 verschieben' }),
    ).not.toBeInTheDocument()
    fireEvent.pointerDown(screen.getByLabelText('Zutat 1'), {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'touch',
      button: 0,
      clientX: 250,
      clientY: 25,
    })
    fireEvent.pointerMove(document, {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'touch',
      clientX: 250,
      clientY: 40,
    })
    await waitFor(() => expect(row.style.transform).not.toBe(''))
    fireEvent.pointerMove(document, {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'touch',
      clientX: 250,
      clientY: 125,
    })
    fireEvent.pointerUp(document, { pointerId: 1, pointerType: 'touch' })
    await waitFor(() =>
      expect(screen.getByLabelText('Zutat 3')).toHaveValue('Salz'),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: [
          { name: 'Mehl', amount: '2', unit: null },
          { name: 'Butter', amount: '3', unit: null },
          { name: 'Salz', amount: '1', unit: null },
        ],
      }),
      1,
      { action: 'keep' },
    )
  })

  it('keeps the original order when keyboard dragging is cancelled', async () => {
    mocks.load.mockResolvedValueOnce({
      ...mocks.recipes[0],
      ingredients: [
        { name: 'Salz', amount: null, unit: null },
        { name: 'Mehl', amount: null, unit: null },
      ],
    })
    renderEditorPage(mocks.recipes[0].id)
    await screen.findByLabelText('Zutat 1')
    const table = screen.getByRole('table', { name: 'Zutaten' })
    within(table)
      .getAllByRole('row')
      .slice(1)
      .forEach((row, index) => {
        vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
          new DOMRect(0, index * 50, 500, 50),
        )
      })
    screen.getByRole('row', { name: 'Zutat 2 verschieben' }).focus()
    await userEvent.keyboard(' {ArrowUp}{Escape}')
    expect(screen.getByLabelText('Zutat 1')).toHaveValue('Salz')
    expect(screen.getByLabelText('Zutat 2')).toHaveValue('Mehl')
  })

  it('keeps the unit selector and remove button interactive without dragging', async () => {
    mocks.load.mockResolvedValueOnce({
      ...mocks.recipes[0],
      ingredients: [{ name: 'Salz', amount: null, unit: null }],
    })
    renderEditorPage(mocks.recipes[0].id)
    await screen.findByLabelText('Zutat 1')
    const row = screen.getByRole('row', { name: 'Zutat 1 verschieben' })
    const unit = screen.getByLabelText('Einheit 1')
    for (const control of [
      unit,
      screen.getByRole('button', { name: 'Zutat 1 entfernen' }),
    ]) {
      fireEvent.pointerDown(control, {
        pointerId: 1,
        isPrimary: true,
        pointerType: 'mouse',
        button: 0,
        clientY: 10,
      })
      fireEvent.pointerMove(document, {
        pointerId: 1,
        isPrimary: true,
        pointerType: 'mouse',
        clientY: 50,
      })
      expect(row.style.transform).toBe('')
      fireEvent.pointerUp(document, { pointerId: 1, pointerType: 'mouse' })
    }
    await userEvent.selectOptions(unit, '7')
    expect(unit).toHaveValue('7')
    await userEvent.click(
      screen.getByRole('button', { name: 'Zutat 1 entfernen' }),
    )
    expect(screen.getByLabelText('Zutat 1')).toHaveValue('')
  })

  it('retains the complete draft on image errors and conflicts and confirms reload', async () => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn(() => 'blob:test'),
        revokeObjectURL: vi.fn(),
      }),
    )
    mocks.update
      .mockRejectedValueOnce(new Error('Ungültiges Rezeptbild.'))
      .mockRejectedValueOnce(
        new RecipeConflictError('Das Rezept wurde zwischenzeitlich geändert.'),
      )
    mocks.load.mockResolvedValueOnce(mocks.recipes[0]).mockResolvedValue({
      ...mocks.recipes[0],
      name: 'Gespeichert',
      revision: 3,
    })
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderEditorPage(mocks.recipes[0].id)
    await screen.findByRole('textbox', { name: /Rezeptname/ })
    await userEvent.clear(screen.getByRole('textbox', { name: /Rezeptname/ }))
    await userEvent.type(
      screen.getByRole('textbox', { name: /Rezeptname/ }),
      'Entwurf',
    )
    const image = new File(['bad'], 'invalid.png', { type: 'image/png' })
    await userEvent.upload(screen.getByLabelText('Rezeptbild'), image)
    expect(
      await screen.findByAltText('Vorschau des Rezeptbildes'),
    ).toHaveAttribute('src', 'blob:test')
    expect(
      screen.queryByText('Bild hierher ziehen oder durchsuchen'),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bild ändern' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Bild entfernen' })).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(
      await screen.findByText('Ungültiges Rezeptbild.'),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    expect(await screen.findByText(/zwischenzeitlich/)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Rezeptname/ })).toHaveValue(
      'Entwurf',
    )
    expect(mocks.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Entwurf' }),
      1,
      { action: 'replace', file: image },
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Gespeicherte Version neu laden' }),
    )
    expect(mocks.load).toHaveBeenCalledOnce()
    await userEvent.click(
      screen.getByRole('button', { name: 'Gespeicherte Version neu laden' }),
    )
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: /Rezeptname/ })).toHaveValue(
        'Gespeichert',
      ),
    )
    expect(
      screen.queryByAltText('Vorschau des Rezeptbildes'),
    ).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledTimes(2)
    log.mockRestore()
  })

  it('blocks in-app navigation but not browser unload for an unsaved draft', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderEditorPage()
    await userEvent.type(
      screen.getByRole('textbox', { name: /Rezeptname/ }),
      'Entwurf',
    )
    const options = mocks.blocker.mock.lastCall?.[0]
    expect(options.enableBeforeUnload).toBe(false)
    expect(options.shouldBlockFn()).toBe(true)
    expect(screen.getByRole('textbox', { name: /Rezeptname/ })).toHaveValue(
      'Entwurf',
    )
    expect(confirm).toHaveBeenCalledOnce()
  })

  it('restores a draft after session revalidation without carrying it to a new session', async () => {
    const cache = { current: null }
    const firstScope = createRecipeScope('session-a')
    const app = render(
      <ChakraProvider value={defaultSystem}>
        <RecipeDraftContext.Provider value={cache}>
          <RecipeFeedbackContext.Provider
            value={{ message: '', setMessage: mocks.setFeedback }}
          >
            <RecipeEditorPage scope={firstScope} />
          </RecipeFeedbackContext.Provider>
        </RecipeDraftContext.Provider>
      </ChakraProvider>,
    )
    await userEvent.type(screen.getByLabelText(/Rezeptname/), 'Entwurf')
    app.rerender(
      <ChakraProvider value={defaultSystem}>
        <div>Session check</div>
      </ChakraProvider>,
    )
    app.rerender(
      <ChakraProvider value={defaultSystem}>
        <RecipeDraftContext.Provider value={cache}>
          <RecipeFeedbackContext.Provider
            value={{ message: '', setMessage: mocks.setFeedback }}
          >
            <RecipeEditorPage scope={createRecipeScope('session-a')} />
          </RecipeFeedbackContext.Provider>
        </RecipeDraftContext.Provider>
      </ChakraProvider>,
    )
    expect(screen.getByLabelText(/Rezeptname/)).toHaveValue('Entwurf')
    app.rerender(
      <ChakraProvider value={defaultSystem}>
        <RecipeDraftContext.Provider value={{ current: null }}>
          <RecipeFeedbackContext.Provider
            value={{ message: '', setMessage: mocks.setFeedback }}
          >
            <RecipeEditorPage
              key="session-b"
              scope={createRecipeScope('session-b')}
            />
          </RecipeFeedbackContext.Provider>
        </RecipeDraftContext.Provider>
      </ChakraProvider>,
    )
    expect(screen.getByLabelText(/Rezeptname/)).toHaveValue('')
  })

  it('edits formatted preparation and removes an existing image', async () => {
    const original = mocks.recipes[0]
    mocks.recipes[0] = {
      ...original,
      preparations:
        '<p>Vorheizen</p><ul><li><p>Rühren</p></li></ul><ol><li><p>Backen</p></li></ol>',
      hasImage: true,
    }
    mocks.update.mockResolvedValue(undefined)
    mocks.load.mockResolvedValue(mocks.recipes[0])
    try {
      renderEditorPage(original.id)
      const editor = await screen.findByRole('textbox', { name: 'Zubereitung' })
      expect(mocks.joditConfig).toMatchObject({
        buttons: ['bold', 'italic', 'underline', 'ul', 'ol'],
        width: '100%',
      })
      expect(editor).toHaveTextContent('Vorheizen')
      expect(
        within(editor).getByText('Rühren').closest('ul'),
      ).toBeInTheDocument()
      const unorderedList = within(editor).getByText('Rühren').closest('ul')
      const orderedList = within(editor).getByText('Backen').closest('ol')
      expect(unorderedList).not.toBeNull()
      expect(orderedList).not.toBeNull()
      if (!unorderedList || !orderedList)
        throw new Error('Expected recipe lists')
      expect(window.getComputedStyle(unorderedList).listStyleType).toBe('disc')
      expect(window.getComputedStyle(orderedList).listStyleType).toBe('decimal')
      fireEvent.input(editor, { target: { innerHTML: '<p>Fertig</p>' } })
      expect(screen.getByAltText('Vorschau des Rezeptbildes')).toHaveAttribute(
        'src',
        expect.stringContaining(original.id),
      )
      expect(
        screen.queryByText('Bild hierher ziehen oder durchsuchen'),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Bild ändern' })).toBeVisible()
      await userEvent.click(
        screen.getByRole('button', { name: 'Bild entfernen' }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Rezept speichern' }),
      )
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          preparations: '<p>Fertig</p>',
        }),
        1,
        { action: 'remove' },
      )
      expect(mocks.update.mock.lastCall?.[0].preparations).toBe('<p>Fertig</p>')
    } finally {
      mocks.recipes[0] = original
    }
  })

  it('shows the drag-and-drop upload area without a metadata notice', () => {
    renderEditorPage()
    expect(
      screen.getByText('Bild hierher ziehen oder durchsuchen'),
    ).toBeVisible()
    expect(screen.getByText('PNG, JPG, GIF oder WebP bis 10 MiB')).toBeVisible()
    expect(screen.getByLabelText('Rezeptbild')).toHaveAttribute('type', 'file')
    expect(
      screen.queryByText(/Standortdaten|Metadaten|metadata/i),
    ).not.toBeInTheDocument()
  })

  it('changes and removes a selected recipe image', async () => {
    const createObjectURL = vi
      .fn()
      .mockReturnValueOnce('blob:first')
      .mockReturnValueOnce('blob:second')
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL,
        revokeObjectURL: vi.fn(),
      }),
    )
    renderEditorPage()
    const fileInput = screen.getByLabelText('Rezeptbild')
    await userEvent.upload(
      fileInput,
      new File(['first'], 'first.png', { type: 'image/png' }),
    )
    expect(
      await screen.findByAltText('Vorschau des Rezeptbildes'),
    ).toHaveAttribute('src', 'blob:first')

    await userEvent.click(screen.getByRole('button', { name: 'Bild ändern' }))
    await userEvent.upload(
      fileInput,
      new File(['second'], 'second.png', { type: 'image/png' }),
    )
    expect(
      await screen.findByAltText('Vorschau des Rezeptbildes'),
    ).toHaveAttribute('src', 'blob:second')

    await userEvent.click(
      screen.getByRole('button', { name: 'Bild entfernen' }),
    )
    expect(
      screen.queryByAltText('Vorschau des Rezeptbildes'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('Bild hierher ziehen oder durchsuchen'),
    ).toBeVisible()
  })

  it('shows a synchronization failure instead of an empty-list success', () => {
    mocks.recipes = []
    mocks.syncStatus = { failed: true, synced: false }
    renderListPage()
    expect(
      screen.getByText('Rezepte können nicht geladen werden.'),
    ).toBeVisible()
    expect(
      screen.queryByText('Noch keine Rezepte vorhanden.'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Keine passenden Rezepte gefunden.'),
    ).not.toBeInTheDocument()
  })

  it('keeps synchronized recipes readable with a warning during a stream failure', () => {
    mocks.syncStatus = { failed: true, synced: true }
    renderListPage()

    expect(
      screen.getByText('Rezepte werden gerade nicht synchronisiert.'),
    ).toBeVisible()
    expect(screen.getAllByRole('link', { name: 'Suppe' })).toHaveLength(2)
    expect(
      screen.getByRole('link', { name: 'Rezept anlegen' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  it('restores normal recipe actions when synchronization recovers', () => {
    mocks.syncStatus = { failed: true, synced: true }
    renderListPage()
    expect(
      screen.getByText('Rezepte werden gerade nicht synchronisiert.'),
    ).toBeVisible()

    act(() => setSyncStatus({ failed: false, synced: true }))

    expect(
      screen.queryByText('Rezepte werden gerade nicht synchronisiert.'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Rezept anlegen' }),
    ).toHaveAttribute('aria-disabled', 'false')
  })

  it('replaces a failed list image with a compact fallback', () => {
    mocks.recipes[0] = { ...mocks.recipes[0], hasImage: true }
    renderListPage()

    const image = screen.getByRole('img', { name: 'Suppe' })
    fireEvent.error(image)

    expect(
      screen.getByRole('img', {
        name: 'Suppe: Bild konnte nicht geladen werden',
      }),
    ).toBeVisible()
    expect(
      screen.queryByText('Das Rezeptbild konnte nicht geladen werden.'),
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Suppe' })).toHaveLength(2)
  })

  it('blocks a confirmed deletion from an already open dialog when synchronization fails', async () => {
    renderViewPage()
    expect(await screen.findByRole('heading', { name: 'Suppe' })).toBeVisible()
    await selectRecipeAction('Löschen')
    expect(
      await screen.findByRole('button', { name: 'Rezept endgültig löschen' }),
    ).toBeVisible()

    act(() => setSyncStatus({ failed: true, synced: true }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Rezept endgültig löschen' }),
    )

    expect(
      await screen.findByText(
        'Rezepte werden gerade nicht synchronisiert. Änderungen sind vorübergehend nicht möglich.',
      ),
    ).toBeVisible()
    expect(mocks.delete).not.toHaveBeenCalled()
  })

  it('blocks opening a new editing session during a synchronization failure', () => {
    mocks.syncStatus = { failed: true, synced: true }
    renderEditorPage()

    expect(
      screen.getByText('Es kann gerade kein Rezept angelegt werden.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('textbox', { name: 'Rezeptname' }),
    ).not.toBeInTheDocument()
  })

  it('blocks a new edit session via direct navigation during a synchronization failure', () => {
    mocks.syncStatus = { failed: true, synced: true }
    renderEditorPage(mocks.recipes[0].id)

    expect(
      screen.getByText('Das Rezept kann gerade nicht bearbeitet werden.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('textbox', { name: 'Rezeptname' }),
    ).not.toBeInTheDocument()
  })

  it('keeps an open draft locally editable while saving is disabled, without saving on recovery', async () => {
    mocks.syncStatus = { failed: true, synced: true }
    mocks.load.mockRejectedValue(new Error('Request failed'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const recipe = { ...mocks.recipes[0] }
    renderEditorPage(recipe.id, {
      recipe,
      initial: recipe,
      draft: { ...recipe, name: 'Suppe neu' },
      image: { action: 'keep' },
      tag: '',
      error: '',
      conflict: false,
      pending: false,
    })

    const name = await screen.findByRole('textbox', { name: 'Rezeptname' })
    expect(name).toHaveValue('Suppe neu')
    fireEvent.change(name, { target: { value: 'Suppe lokal' } })
    expect(name).toHaveValue('Suppe lokal')
    expect(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    ).toBeDisabled()

    act(() => setSyncStatus({ failed: false, synced: true }))

    expect(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    ).toBeEnabled()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('prevents direct form submission during a synchronization failure', async () => {
    const recipe = recipeWithDetails(crypto.randomUUID(), '', {})
    renderEditorPage(undefined, {
      recipe: undefined,
      initial: recipe,
      draft: { ...recipe, name: 'Entwurf' },
      image: { action: 'keep' },
      tag: '',
      error: '',
      conflict: false,
      pending: false,
    })
    const name = await screen.findByRole('textbox', { name: 'Rezeptname' })
    act(() => setSyncStatus({ failed: true, synced: true }))

    const form = name.closest('form')
    if (!form) throw new Error('Form not found')
    fireEvent.submit(form)

    expect(
      await screen.findByText(
        'Rezepte werden gerade nicht synchronisiert. Änderungen sind vorübergehend nicht möglich.',
      ),
    ).toBeVisible()
    expect(mocks.create).not.toHaveBeenCalled()
    expect(name).toHaveValue('Entwurf')
  })

  it('shows placeholder tiles below the toolbar while recipes are loading', () => {
    mocks.recipes = []
    mocks.isLoading = true
    renderListPage()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Rezepte werden geladen …',
    )
    expect(
      screen.getByRole('searchbox', { name: 'Rezepte durchsuchen' }),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Rezept anlegen' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(
      screen.queryByText('Noch keine Rezepte vorhanden.'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Keine passenden Rezepte gefunden.'),
    ).not.toBeInTheDocument()
  })

  it('replaces the placeholder tiles with recipes, the empty state, or a synchronization error', () => {
    mocks.isLoading = true
    const page = renderListPage()
    const rerender = () =>
      page.rerender(
        <ChakraProvider value={defaultSystem}>
          <RecipeDraftContext.Provider value={{ current: null }}>
            <RecipeOverviewSearchContext.Provider value={{ current: {} }}>
              <RecipeFeedbackContext.Provider
                value={{ message: '', setMessage: mocks.setFeedback }}
              >
                <ListPageHarness initialSearch={{}} />
              </RecipeFeedbackContext.Provider>
            </RecipeOverviewSearchContext.Provider>
          </RecipeDraftContext.Provider>
        </ChakraProvider>,
      )
    expect(screen.getByText('Rezepte werden geladen …')).toBeInTheDocument()

    mocks.isLoading = false
    rerender()
    expect(
      screen.queryByText('Rezepte werden geladen …'),
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)

    mocks.recipes = []
    mocks.isLoading = true
    rerender()
    expect(screen.getByText('Rezepte werden geladen …')).toBeInTheDocument()
    mocks.isLoading = false
    rerender()
    expect(screen.getByText('Noch keine Rezepte vorhanden.')).toBeVisible()

    mocks.isLoading = true
    rerender()
    act(() => setSyncStatus({ failed: true, synced: false }))
    expect(
      screen.queryByText('Rezepte werden geladen …'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('Rezepte können nicht geladen werden.'),
    ).toBeVisible()
  })
})
