// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecipesPage } from './RecipesPage'
import type { TestRecipeScopeOptions } from '@/test/recipes'
import type { Recipe } from '@/lib/recipe'
import { createTestRecipeScope } from '@/test/recipes'
import { renderPage } from '@/test/render'

const firstSoup: Recipe = {
  id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 1,
  tags: ['vegan'],
}
const secondSoup: Recipe = {
  id: 'd0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 2,
}

const stale = 'Rezepte werden gerade nicht synchronisiert.'
const syncFailure = 'Rezepte können nicht geladen werden.'
const emptyCollection = 'Noch keine Rezepte vorhanden.'
const noMatch = 'Keine passenden Rezepte gefunden.'
const loading = 'Rezepte werden geladen …'

beforeEach(() => {
  // Stream failures are reported on the console by design.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Renders the overview with recipes held by the in-memory stream. */
async function renderOverview(
  options: TestRecipeScopeOptions & { feedback?: string } = {},
) {
  const { feedback, ...scopeOptions } = options
  const test = createTestRecipeScope({
    recipes: [firstSoup, secondSoup],
    ...scopeOptions,
  })
  const page = await renderPage(
    <RecipesPage onSearchChange={() => {}} scope={test.scope} search={{}} />,
    { feedback },
  )
  return { ...page, ...test }
}

function createLink() {
  return screen.getByRole('link', { name: 'Rezept anlegen' })
}

describe('RecipesPage overview', () => {
  it('offers recipe creation when the collection is empty', async () => {
    const { router, user } = await renderOverview({
      feedback: 'Gespeichert',
      recipes: [],
    })

    expect(
      await screen.findByRole('heading', { name: emptyCollection }),
    ).toBeVisible()
    const create = screen.getByRole('link', { name: 'Erstes Rezept anlegen' })
    expect(create).toHaveAttribute('href', '/new')
    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert')

    await user.click(create)

    expect(router.state.location.pathname).toBe('/new')
    expect(screen.queryByText('Gespeichert')).not.toBeInTheDocument()
  })

  it('shows neither a repeated page heading nor an introductory text', async () => {
    await renderOverview()

    expect(await screen.findAllByRole('listitem')).toHaveLength(2)
    expect(
      screen.queryByRole('heading', { name: 'Rezepte' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Deine Rezepte an einem Ort.'),
    ).not.toBeInTheDocument()
  })

  it('shows recipe tile metadata without edit or delete actions', async () => {
    const longTitle =
      'A very long recipe title that should be truncated on a single line'
    const longTitleRecipe: Recipe = {
      ...firstSoup,
      category: '10',
      difficulty: 'medium',
      hasImage: true,
      name: longTitle,
      rating: 4,
    }
    await renderOverview({
      recipes: [
        longTitleRecipe,
        {
          ...secondSoup,
          category: null,
          difficulty: null,
          hasImage: false,
          name: 'Unrated placeholder',
          rating: null,
        },
        {
          category: '11',
          difficulty: 'easy',
          hasImage: false,
          id: 'e0ad6b0a-a003-40b5-b9a2-65a832f0be82',
          name: 'Rated placeholder',
          rating: 2,
        },
        {
          category: '10',
          difficulty: 'hard',
          hasImage: true,
          id: 'f0ad6b0a-a003-40b5-b9a2-65a832f0be82',
          name: 'Unrated image',
          rating: null,
        },
      ],
    })
    await screen.findByText(longTitle)
    const tile = (recipeName: string) => {
      const card = screen.getByText(recipeName).closest('li')
      if (!card) throw new Error(`Expected recipe tile for ${recipeName}`)
      return within(card)
    }

    for (const name of ['Kachelansicht', 'Listenansicht'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: 'Rezeptansicht' }),
    ).not.toBeInTheDocument()

    // Images load lazily; tiles without an image show an icon placeholder.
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

    // Ratings are five stars without a numeric label; unrated tiles omit them.
    for (const [name, stars] of [
      [longTitle, 4],
      ['Rated placeholder', 2],
    ] as const) {
      const rating = tile(name).getByRole('img', {
        name: `Bewertung: ${stars} von 5 Sternen`,
      })
      expect(rating.querySelectorAll('svg')).toHaveLength(5)
      expect(rating).not.toHaveTextContent(`${stars} / 5`)
    }
    for (const name of ['Unrated placeholder', 'Unrated image'])
      expect(
        tile(name).queryByRole('img', { name: /Bewertung: \d von 5 Sternen/ }),
      ).not.toBeInTheDocument()

    // Category and difficulty appear as plain values without labels.
    expect(tile(longTitle).getByText('Sonstiges')).toHaveStyle({
      fontSize: 'var(--chakra-font-sizes-sm)',
      marginTop: 'var(--chakra-spacing-1)',
    })
    expect(
      tile('Unrated placeholder').getByText('Keine Kategorie'),
    ).toBeVisible()
    for (const text of [
      'Bewertung: 4 / 5',
      'Kategorie: Sonstiges',
      'Schwierigkeit: Mittel',
      'Keine Angabe',
    ])
      expect(screen.queryByText(text)).not.toBeInTheDocument()
    for (const [name, difficulty, palette] of [
      [longTitle, 'Mittel', 'yellow'],
      ['Rated placeholder', 'Einfach', 'green'],
      ['Unrated image', 'Schwer', 'red'],
    ]) {
      const badge = tile(name).getByText(difficulty)
      expect(badge).toBeVisible()
      expect(
        getComputedStyle(badge).getPropertyValue(
          '--chakra-colors-color-palette-subtle',
        ),
      ).toBe(`var(--chakra-colors-${palette}-subtle)`)
    }
    for (const difficulty of ['Einfach', 'Mittel', 'Schwer'])
      expect(
        tile('Unrated placeholder').queryByText(difficulty),
      ).not.toBeInTheDocument()

    expect(screen.getByText(longTitle)).toHaveStyle({
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    })
    expect(
      tile(longTitle).getByRole('link', { name: longTitle }),
    ).toHaveAttribute('href', `/${longTitleRecipe.id}`)
    expect(tile(longTitle).queryByText('Bearbeiten')).not.toBeInTheDocument()
    expect(tile(longTitle).queryByText('Löschen')).not.toBeInTheDocument()
  })

  it('places recipe creation after the overview controls and clears feedback on click', async () => {
    const { router, user } = await renderOverview({
      feedback: 'Previous save feedback',
    })
    await screen.findAllByRole('listitem')

    const create = createLink()
    const searchField = screen.getByRole('searchbox', {
      name: 'Rezepte durchsuchen',
    })
    const sortButton = screen.getByRole('button', { name: 'Sortieren' })
    const filterButton = screen.getByRole('button', { name: 'Filter' })
    const toolbar = create.parentElement
    const searchArea = [...(toolbar?.children ?? [])].find((child) =>
      child.contains(searchField),
    )
    expect(create).toHaveAttribute('href', '/new')
    expect(searchArea?.nextElementSibling).toBe(sortButton.parentElement)
    expect(sortButton.parentElement?.nextElementSibling).toBe(
      filterButton.parentElement,
    )
    expect(filterButton.parentElement?.nextElementSibling).toBe(create)
    expect(toolbar?.lastElementChild).toBe(create)
    expect(filterButton.parentElement).toHaveStyle({
      justifyContent: 'flex-end',
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Previous save feedback',
    )

    await user.click(create)

    expect(router.state.location.pathname).toBe('/new')
    expect(screen.queryByText('Previous save feedback')).not.toBeInTheDocument()
  })

  it('disables recipe creation while loading', async () => {
    const { router, user } = await renderOverview({ collection: 'loading' })

    expect(createLink()).toHaveAttribute('aria-disabled', 'true')
    await user.click(createLink())
    expect(router.state.location.pathname).toBe('/')
  })

  it('disables recipe creation during synchronization errors', async () => {
    const { stream } = await renderOverview()
    await screen.findAllByRole('listitem')
    expect(createLink()).toHaveAttribute('aria-disabled', 'false')

    act(() => stream.fail())

    expect(createLink()).toHaveAttribute('aria-disabled', 'true')
  })

  it('disables recipe creation when the first synchronization fails', async () => {
    const { stream } = await renderOverview({ collection: 'loading' })

    act(() => stream.fail())

    expect(screen.getByText(syncFailure)).toBeVisible()
    expect(createLink()).toHaveAttribute('aria-disabled', 'true')
  })

  it('links each entire tile to its recipe even when names match', async () => {
    const { user } = await renderOverview()

    const links = await screen.findAllByRole('link', { name: 'Suppe' })
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/${firstSoup.id}`,
      `/${secondSoup.id}`,
    ])
    for (
      let attempt = 0;
      attempt < 30 && document.activeElement !== links[0];
      attempt++
    )
      await user.tab()
    expect(links[0]).toHaveFocus()
    expect(links[0]).toContainElement(screen.getAllByText('Suppe')[0])
  })

  it('shows a synchronization failure instead of an empty-list success', async () => {
    const { stream } = await renderOverview({ recipes: [], synced: false })

    act(() => stream.fail())

    expect(screen.getByText(syncFailure)).toBeVisible()
    expect(screen.queryByText(emptyCollection)).not.toBeInTheDocument()
    expect(screen.queryByText(noMatch)).not.toBeInTheDocument()
  })

  it('keeps synchronized recipes readable with a warning during a stream failure and recovers', async () => {
    const { stream } = await renderOverview()
    await screen.findAllByRole('listitem')

    act(() => stream.fail())

    expect(screen.getByRole('alert')).toHaveTextContent(stale)
    expect(screen.getAllByRole('link', { name: 'Suppe' })).toHaveLength(2)
    expect(createLink()).toHaveAttribute('aria-disabled', 'true')

    act(() => stream.recover())

    expect(screen.queryByText(stale)).not.toBeInTheDocument()
    expect(createLink()).toHaveAttribute('aria-disabled', 'false')
  })

  it('replaces a failed list image with a compact fallback', async () => {
    await renderOverview({
      recipes: [{ ...firstSoup, hasImage: true }, secondSoup],
    })

    fireEvent.error(await screen.findByRole('img', { name: 'Suppe' }))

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

  it('shows placeholder tiles below the toolbar while recipes are loading', async () => {
    await renderOverview({ collection: 'loading' })

    expect(screen.getByRole('status')).toHaveTextContent(loading)
    expect(
      screen.getByRole('searchbox', { name: 'Rezepte durchsuchen' }),
    ).toBeVisible()
    expect(createLink()).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.queryByText(emptyCollection)).not.toBeInTheDocument()
    expect(screen.queryByText(noMatch)).not.toBeInTheDocument()
  })

  it.each([
    [
      'recipes',
      [firstSoup, secondSoup],
      (stream: { deliver: () => void }) => stream.deliver(),
      () => expect(screen.getAllByRole('listitem')).toHaveLength(2),
    ],
    [
      'the empty state',
      [],
      (stream: { deliver: () => void }) => stream.deliver(),
      () => expect(screen.getByText(emptyCollection)).toBeVisible(),
    ],
    [
      'a synchronization error',
      [],
      (stream: { fail: () => void }) => stream.fail(),
      () => expect(screen.getByText(syncFailure)).toBeVisible(),
    ],
  ] as const)(
    'replaces the placeholder tiles with %s',
    async (_outcome, recipes, settle, expectOutcome) => {
      const { stream } = await renderOverview({
        collection: 'loading',
        recipes: [...recipes],
      })
      expect(screen.getByText(loading)).toBeInTheDocument()

      act(() => settle(stream))

      expect(screen.queryByText(loading)).not.toBeInTheDocument()
      expectOutcome()
    },
  )
})
