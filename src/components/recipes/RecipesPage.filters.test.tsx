// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestRecipeScope } from '@/test/recipes'
import { renderPage } from '@/test/render'
import { RecipesPage } from './RecipesPage'
import type { Recipe } from '@/lib/recipe'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'

const noMatch = 'Keine passenden Rezepte gefunden.'
const resetAll = 'Suche und Filter zurücksetzen'

const defaultRecipes: Array<Recipe> = [
  {
    id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
    name: 'Suppe',
    revision: 1,
    tags: ['vegan'],
  },
  { id: 'd0ad6b0a-a003-40b5-b9a2-65a832f0be82', name: 'Suppe', revision: 2 },
]

function recipe(index: number, name: string, details: Partial<Recipe> = {}) {
  return {
    id: `a0000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    name,
    ...details,
  }
}

beforeEach(() => {
  // Stream failures are reported on the console by design.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/**
 * Renders the overview with its search held like the route's validated
 * search parameters: every change the page writes is recorded, may be
 * deferred like a router that catches up later, and the URL can change
 * from outside (history navigation).
 */
async function renderOverview(
  options: { recipes?: Array<Recipe>; search?: RecipeOverviewSearch } = {},
) {
  const test = createTestRecipeScope({
    recipes: options.recipes ?? defaultRecipes,
  })
  const url = {
    changes: [] as Array<RecipeOverviewSearch>,
    replacements: 0,
    defer: false,
    deferred: [] as Array<() => void>,
    navigate: (_search: RecipeOverviewSearch) => {},
  }
  function Harness() {
    const [search, setSearch] = useState(options.search ?? {})
    url.navigate = setSearch
    return (
      <RecipesPage
        onSearchChange={(next, changeOptions) => {
          url.changes.push(next)
          if (changeOptions?.replace) url.replacements += 1
          if (url.defer) url.deferred.push(() => setSearch(next))
          else setSearch(next)
        }}
        scope={test.scope}
        search={search}
      />
    )
  }
  const page = await renderPage(<Harness />)
  await screen.findByRole('searchbox', { name: 'Rezepte durchsuchen' })
  return { ...page, ...test, url }
}

function searchField() {
  return screen.getByRole('searchbox', { name: 'Rezepte durchsuchen' })
}

/**
 * Recipe names of the displayed tiles in display order, also while the
 * modal filter drawer hides the page from the accessibility tree.
 */
function tileNames() {
  return screen
    .queryAllByRole('listitem', { hidden: true })
    .map((tile) =>
      within(tile)
        .getByRole('link', { hidden: true })
        .getAttribute('aria-label'),
    )
}

async function openFilters(
  user: Awaited<ReturnType<typeof renderOverview>>['user'],
  name = 'Filter',
) {
  await user.click(screen.getByRole('button', { name }))
  return screen.findByRole('dialog', { name: 'Filter' })
}

describe('RecipesPage filters and search', () => {
  it('clears every filter from the no-results state', async () => {
    const { user } = await renderOverview({
      recipes: [
        recipe(1, 'Suppe', {
          category: '2',
          difficulty: 'easy',
          rating: 2,
          tags: ['vegan'],
        }),
      ],
    })

    await openFilters(user)
    await user.click(screen.getByRole('button', { name: 'Weitere anzeigen' }))
    await user.click(screen.getByRole('checkbox', { name: 'Hauptgerichte' }))
    await user.click(screen.getByRole('checkbox', { name: 'Mittel' }))
    await user.click(screen.getByRole('radio', { name: '4 Sterne oder höher' }))
    await user.click(screen.getByRole('checkbox', { name: 'vegan' }))
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))
    expect(screen.getByRole('heading', { name: noMatch })).toBeVisible()

    await user.click(screen.getByRole('button', { name: resetAll }))

    expect(screen.getByText('Suppe')).toBeVisible()
    await openFilters(user)
    for (const name of ['Hauptgerichte', 'Mittel', 'vegan'])
      expect(screen.getByRole('checkbox', { name })).not.toBeChecked()
    expect(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    ).not.toBeChecked()
  })

  it('combines filters, includes descendant categories, excludes unrated recipes, and requires every selected tag', async () => {
    const { user } = await renderOverview({
      recipes: [
        recipe(1, 'Parent match', {
          category: '10',
          difficulty: 'medium',
          rating: 4,
          tags: ['vegan', 'quick'],
        }),
        recipe(2, 'Child match', {
          category: '11',
          difficulty: 'medium',
          rating: 5,
          tags: ['vegan', 'quick', 'spicy'],
        }),
        recipe(3, 'Missing tag', {
          category: '11',
          difficulty: 'medium',
          rating: 5,
          tags: ['vegan'],
        }),
        recipe(4, 'Below rating', {
          category: '11',
          difficulty: 'medium',
          rating: 3,
          tags: ['vegan', 'quick'],
        }),
        recipe(5, 'Unrated', {
          category: '11',
          difficulty: 'medium',
          rating: null,
          tags: ['vegan', 'quick'],
        }),
        recipe(6, 'Wrong difficulty', {
          category: '11',
          difficulty: 'easy',
          rating: 5,
          tags: ['vegan', 'quick'],
        }),
        recipe(7, 'Wrong category', {
          category: '1',
          difficulty: 'medium',
          rating: 5,
          tags: ['vegan', 'quick'],
        }),
      ],
    })

    await openFilters(user)
    await user.click(screen.getByRole('button', { name: 'Weitere anzeigen' }))
    const ratingGroup = screen.getByRole('radiogroup', { name: 'Bewertung' })
    const ratings = within(ratingGroup).getAllByRole('radio')
    expect(ratings).toHaveLength(5)
    for (const radio of ratings) expect(radio).not.toBeChecked()
    expect(
      within(ratingGroup).queryByRole('radio', { name: 'Alle Bewertungen' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Sonstiges' }))
    await user.click(screen.getByRole('checkbox', { name: 'Mittel' }))
    await user.click(screen.getByRole('radio', { name: '4 Sterne oder höher' }))
    await user.click(screen.getByRole('checkbox', { name: 'vegan' }))
    await user.click(screen.getByRole('checkbox', { name: 'quick' }))
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))

    expect(tileNames()).toEqual(['Child match', 'Parent match'])

    // Further categories and difficulties widen the selection.
    await openFilters(user, 'Filter (5)')
    await user.click(screen.getByRole('checkbox', { name: 'Hauptgerichte' }))
    await user.click(screen.getByRole('checkbox', { name: 'Einfach' }))
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))
    expect(screen.getByRole('button', { name: 'Filter (7)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(tileNames()).toEqual([
      'Child match',
      'Parent match',
      'Wrong category',
      'Wrong difficulty',
    ])

    await openFilters(user, 'Filter (7)')
    await user.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    for (const radio of within(
      screen.getByRole('radiogroup', { name: 'Bewertung' }),
    ).getAllByRole('radio'))
      expect(radio).not.toBeChecked()
    for (const name of ['Mittel', 'Einfach', 'Hauptgerichte', 'quick'])
      expect(screen.getByRole('checkbox', { name })).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))
    expect(tileNames()).toHaveLength(7)
  })

  it('writes applied filters and sort order to the URL but not drawer edits', async () => {
    const { url, user } = await renderOverview({
      recipes: [
        recipe(1, 'Suppe', { category: '2', rating: 2, tags: ['vegan'] }),
      ],
    })

    await user.click(screen.getByRole('button', { name: 'Sortieren' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Titel (Z-A)' }))
    expect(url.changes).toEqual([{ sort: 'title-desc' }])

    await openFilters(user)
    await user.click(screen.getByRole('checkbox', { name: 'Suppen' }))
    await user.click(screen.getByRole('checkbox', { name: 'vegan' }))
    await user.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    await user.click(screen.getByRole('checkbox', { name: 'Suppen' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(url.changes).toHaveLength(1)

    await openFilters(user)
    await user.click(screen.getByRole('checkbox', { name: 'Suppen' }))
    await user.click(screen.getByRole('radio', { name: '4 Sterne oder höher' }))
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))
    expect(url.changes.at(-1)).toEqual({
      category: ['2'],
      rating: 4,
      sort: 'title-desc',
    })

    await user.click(screen.getByRole('button', { name: resetAll }))
    expect(url.changes.at(-1)).toEqual({ sort: 'title-desc' })
    expect(screen.getByText('Suppe')).toBeVisible()
  })

  it('restores filters and sort order from the URL', async () => {
    const { url, user } = await renderOverview({
      recipes: [
        recipe(1, 'Alpha', { category: '2', rating: 5 }),
        recipe(2, 'Beta', { category: '2', rating: 4 }),
        recipe(3, 'Gamma', { category: '1', rating: 5 }),
      ],
      search: { category: ['2'], rating: 4, sort: 'title-desc' },
    })

    expect(await screen.findAllByRole('listitem')).toHaveLength(2)
    expect(tileNames()).toEqual(['Beta', 'Alpha'])

    await openFilters(user, 'Filter (2)')
    expect(screen.getByRole('checkbox', { name: 'Suppen' })).toBeChecked()
    expect(
      screen.getByRole('radio', { name: '4 Sterne oder höher' }),
    ).toBeChecked()
    expect(url.changes).toEqual([])
  })

  it('keeps an applied tag from the URL that no recipe has', async () => {
    const { user } = await renderOverview({ search: { tag: ['unbekannt'] } })

    expect(await screen.findByRole('heading', { name: noMatch })).toBeVisible()

    await openFilters(user, 'Filter (1)')
    expect(screen.getByRole('checkbox', { name: 'unbekannt' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).not.toBeChecked()
  })

  it('searches recipes while typing and combines the search with filters and sorting', async () => {
    const { url, user } = await renderOverview({
      recipes: [
        recipe(1, 'Käsespätzle', {
          category: '1',
          ingredients: [{ amount: null, name: 'Bergkäse', unit: null }],
        }),
        recipe(2, 'Käsekuchen', {
          category: '6',
          preparations: '<p>Mit Zwiebeln servieren</p>',
        }),
        recipe(3, 'Zwiebelsuppe', { category: '2', tags: ['käse'] }),
        recipe(4, 'Tomatensalat', { category: '3' }),
      ],
    })
    await screen.findAllByRole('listitem')
    expect(
      screen.queryByRole('button', { name: 'Suche leeren' }),
    ).not.toBeInTheDocument()

    // Matches names, ingredients and tags, ignoring case and diacritics.
    await user.type(searchField(), 'KASE')
    expect(tileNames()).toEqual(['Käsekuchen', 'Käsespätzle', 'Zwiebelsuppe'])
    expect(url.changes.at(-1)).toEqual({ q: 'KASE' })
    expect(url.replacements).toBe(url.changes.length)

    // Every term must match; preparation text counts too.
    await user.type(searchField(), ' zwiebel')
    expect(tileNames()).toEqual(['Zwiebelsuppe'])

    await user.clear(searchField())
    await user.type(searchField(), 'käse')
    await user.click(screen.getByRole('button', { name: 'Sortieren' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Titel (Z-A)' }))
    await openFilters(user)
    await user.click(screen.getByRole('button', { name: 'Weitere anzeigen' }))
    await user.click(screen.getByRole('checkbox', { name: 'Kuchen' }))
    await user.click(screen.getByRole('checkbox', { name: 'Hauptgerichte' }))
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))
    expect(url.changes.at(-1)).toEqual({
      category: ['6', '1'],
      q: 'käse',
      sort: 'title-desc',
    })
    expect(tileNames()).toEqual(['Käsespätzle', 'Käsekuchen'])

    await user.click(screen.getByRole('button', { name: 'Suche leeren' }))
    expect(searchField()).toHaveValue('')
    expect(url.changes.at(-1)).toEqual({
      category: ['6', '1'],
      sort: 'title-desc',
    })
    expect(tileNames()).toEqual(['Käsespätzle', 'Käsekuchen'])
    expect(screen.getByRole('button', { name: 'Filter (2)' })).toBeVisible()
  })

  it('keeps typed text while the URL catches up and follows external URL changes', async () => {
    const { url, user } = await renderOverview()
    await screen.findAllByRole('listitem')

    url.defer = true
    await user.type(searchField(), 'suppe')
    act(() => url.deferred.shift()?.())
    act(() => url.deferred.shift()?.())
    expect(searchField()).toHaveValue('suppe')
    act(() => url.deferred.forEach((apply) => apply()))
    expect(searchField()).toHaveValue('suppe')
    url.defer = false

    act(() => url.navigate({ q: 'vegan' }))
    expect(searchField()).toHaveValue('vegan')
    act(() => url.navigate({}))
    expect(searchField()).toHaveValue('')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('resets search and filters from the no-match state but keeps the sort order', async () => {
    const { url, user } = await renderOverview({
      search: { sort: 'title-desc', tag: ['vegan'] },
    })
    await screen.findAllByRole('listitem')

    await user.type(searchField(), 'nichts')
    expect(screen.getByRole('heading', { name: noMatch })).toBeVisible()

    await user.click(screen.getByRole('button', { name: resetAll }))
    expect(url.changes.at(-1)).toEqual({ sort: 'title-desc' })
    expect(searchField()).toHaveValue('')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Filter' })).toBeVisible()
  })

  it('pre-fills the search from the URL and searches stale recipes during a synchronization failure', async () => {
    const { stream } = await renderOverview({
      recipes: [recipe(1, 'Käsespätzle'), recipe(2, 'Tomatensalat')],
      search: { q: 'kase' },
    })
    await screen.findAllByRole('listitem')

    act(() => stream.fail())

    expect(searchField()).toHaveValue('kase')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Rezepte werden gerade nicht synchronisiert.',
    )
    expect(tileNames()).toEqual(['Käsespätzle'])
    expect(screen.getByRole('button', { name: 'Filter' })).toBeEnabled()
  })

  it('applies filter drafts together and resets them without changing applied filters', async () => {
    const { user } = await renderOverview({
      recipes: [
        recipe(1, 'Filtered', { category: '10', tags: ['vegan'] }),
        recipe(2, 'Other', { category: '1', tags: ['vegan'] }),
      ],
    })
    expect(screen.getByRole('button', { name: 'Filter' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(
      screen.queryByRole('button', { name: 'Filter zurücksetzen' }),
    ).not.toBeInTheDocument()

    await openFilters(user)
    await user.click(screen.getByRole('button', { name: 'Weitere anzeigen' }))
    await user.click(screen.getByRole('checkbox', { name: 'Sonstiges' }))
    await user.click(screen.getByRole('checkbox', { name: 'vegan' }))
    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toHaveAttribute('aria-expanded', 'true')
    // Drafts do not filter the list until they are applied.
    expect(screen.getByText('Other')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))

    expect(screen.getByRole('button', { name: 'Filter (2)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(tileNames()).toEqual(['Filtered'])

    // Resetting the drafts keeps the applied filters until they are applied.
    await openFilters(user, 'Filter (2)')
    await user.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    expect(
      screen.queryByRole('button', { name: 'Filter zurücksetzen' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Sonstiges' }),
    ).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).not.toBeChecked()
    expect(tileNames()).toEqual(['Filtered'])

    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    await openFilters(user, 'Filter (2)')
    expect(screen.getByRole('checkbox', { name: 'Sonstiges' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'vegan' })).toBeChecked()
    await user.click(
      screen.getByRole('button', { name: 'Filter zurücksetzen' }),
    )
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))

    expect(screen.getByRole('button', { name: 'Filter' })).toBeVisible()
    expect(tileNames()).toEqual(['Filtered', 'Other'])
  })

  it.each(['cancel', 'close', 'escape', 'backdrop'] as const)(
    'discards filter drafts on %s dismissal',
    async (dismissal) => {
      const { user } = await renderOverview()
      await openFilters(user)
      await user.click(
        screen.getByRole('radio', { name: '4 Sterne oder höher' }),
      )

      if (dismissal === 'cancel')
        await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
      else if (dismissal === 'close')
        await user.click(screen.getByRole('button', { name: 'Schließen' }))
      else if (dismissal === 'escape') await user.keyboard('{Escape}')
      else {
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
      await openFilters(user)
      expect(
        screen.getByRole('radio', { name: '4 Sterne oder höher' }),
      ).not.toBeChecked()
    },
  )

  it('shows selected options beyond the first five and expands long tag lists', async () => {
    const { user } = await renderOverview({
      recipes: Array.from({ length: 7 }, (_, index) =>
        recipe(index + 1, `Recipe ${index + 1}`, {
          tags: [`tag-${index + 1}`],
        }),
      ),
    })
    await openFilters(user)

    const categories = within(screen.getByRole('group', { name: 'Kategorie' }))
    await user.click(
      categories.getByRole('button', { name: 'Weitere anzeigen' }),
    )
    await user.click(categories.getByRole('checkbox', { name: 'Sonstiges' }))
    await user.click(
      categories.getByRole('button', { name: 'Weniger anzeigen' }),
    )
    expect(
      categories.getByRole('checkbox', { name: 'Sonstiges' }),
    ).toBeChecked()
    expect(categories.getByRole('checkbox', { name: 'Salate' })).toBeVisible()
    expect(
      categories.queryByRole('checkbox', { name: 'Kuchen' }),
    ).not.toBeInTheDocument()

    const tags = within(screen.getByRole('group', { name: 'Tags' }))
    expect(
      tags.getAllByRole('checkbox').map((box) => box.getAttribute('value')),
    ).toEqual(['tag-1', 'tag-2', 'tag-3', 'tag-4', 'tag-5'])
    await user.click(tags.getByRole('button', { name: 'Weitere anzeigen' }))
    await user.click(tags.getByRole('checkbox', { name: 'tag-7' }))
    await user.click(tags.getByRole('button', { name: 'Weniger anzeigen' }))
    expect(tags.getByRole('checkbox', { name: 'tag-7' })).toBeChecked()
    expect(
      tags.queryByRole('checkbox', { name: 'tag-6' }),
    ).not.toBeInTheDocument()
  })

  it('does not offer expansion when the tag group has exactly five options', async () => {
    const { user } = await renderOverview({
      recipes: Array.from({ length: 5 }, (_, index) =>
        recipe(index + 1, `Recipe ${index + 1}`, {
          tags: [`tag-${index + 1}`],
        }),
      ),
    })
    await openFilters(user)

    const tags = within(screen.getByRole('group', { name: 'Tags' }))
    expect(tags.getAllByRole('checkbox')).toHaveLength(5)
    expect(
      tags.queryByRole('button', { name: 'Weitere anzeigen' }),
    ).not.toBeInTheDocument()
  })

  it('keeps selected synchronized tags available after the recipe list changes', async () => {
    const tagged = recipe(1, 'Tagged', { tags: ['old-tag'] })
    const { stream, user } = await renderOverview({ recipes: [tagged] })
    await openFilters(user)
    await user.click(screen.getByRole('checkbox', { name: 'old-tag' }))
    await user.click(screen.getByRole('button', { name: 'Filter anwenden' }))

    act(() => {
      stream.remove(tagged.id)
      stream.upsert(recipe(2, 'New tag', { tags: ['new-tag'] }))
    })
    await openFilters(user, 'Filter (1)')

    expect(screen.getByRole('checkbox', { name: 'old-tag' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'new-tag' })).toBeVisible()
  })

  it('keeps drawer footer actions visible outside the scrolling filter body', async () => {
    const { user } = await renderOverview()
    const dialog = within(await openFilters(user))

    const cancel = dialog.getByRole('button', { name: 'Abbrechen' })
    const footer = cancel.closest('.chakra-drawer__footer')
    expect(footer).toBeVisible()
    expect(footer?.previousElementSibling).toHaveStyle({ overflowY: 'auto' })
    expect(footer).toContainElement(
      dialog.getByRole('button', { name: 'Filter anwenden' }),
    )
  })

  it('sorts titles and ratings in both directions with unrated recipes last', async () => {
    const { user } = await renderOverview({
      recipes: [
        recipe(1, 'Carrot', { rating: 5 }),
        recipe(2, 'Apple', { rating: null }),
        recipe(3, 'Banana', { rating: 2 }),
      ],
    })
    await screen.findAllByRole('listitem')
    expect(tileNames()).toEqual(['Apple', 'Banana', 'Carrot'])

    async function sortBy(name: string) {
      await user.click(screen.getByRole('button', { name: 'Sortieren' }))
      await user.click(screen.getByRole('menuitemradio', { name }))
    }

    await user.click(screen.getByRole('button', { name: 'Sortieren' }))
    expect(
      screen.getByRole('menuitemradio', { name: 'Titel (A-Z)' }),
    ).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('menuitemradio', { name: 'Titel (Z-A)' }))
    expect(tileNames()).toEqual(['Carrot', 'Banana', 'Apple'])

    await sortBy('Bewertung (höchste zuerst)')
    expect(tileNames()).toEqual(['Carrot', 'Banana', 'Apple'])
    await user.click(screen.getByRole('button', { name: 'Sortieren' }))
    expect(
      screen.getByRole('menuitemradio', { name: 'Bewertung (höchste zuerst)' }),
    ).toHaveAttribute('aria-checked', 'true')
    await user.click(
      screen.getByRole('menuitemradio', {
        name: 'Bewertung (niedrigste zuerst)',
      }),
    )
    expect(tileNames()).toEqual(['Banana', 'Carrot', 'Apple'])
  })

  it.each([
    ['Kategorie (A-Z)', ['Alpha', 'Beta', 'Zulu', 'Missing']],
    ['Kategorie (Z-A)', ['Zulu', 'Alpha', 'Beta', 'Missing']],
    ['Schwierigkeit (leicht zuerst)', ['Alpha', 'Beta', 'Zulu', 'Missing']],
    ['Schwierigkeit (schwer zuerst)', ['Zulu', 'Alpha', 'Beta', 'Missing']],
  ])('sorts by %s with missing values last', async (sortOrder, expected) => {
    const { user } = await renderOverview({
      recipes: [
        recipe(1, 'Zulu', { category: '2', difficulty: 'hard' }),
        recipe(2, 'Beta', { category: '1', difficulty: 'easy' }),
        recipe(3, 'Alpha', { category: '1', difficulty: 'easy' }),
        recipe(4, 'Missing', { category: null, difficulty: null }),
      ],
    })
    await screen.findAllByRole('listitem')

    await user.click(screen.getByRole('button', { name: 'Sortieren' }))
    await user.click(screen.getByRole('menuitemradio', { name: sortOrder }))

    expect(tileNames()).toEqual(expected)
  })
})
