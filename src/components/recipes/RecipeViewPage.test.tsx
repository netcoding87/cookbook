// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecipeViewPage } from './RecipeViewPage'
import type { HttpHandler } from 'msw'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import type { TestRecipeScopeOptions } from '@/test/recipes'
import { syncBlockedMessage, syncPendingDeletedMessage } from '@/db/collections'
import { server } from '@/test/msw/server'
import { createTestRecipeScope } from '@/test/recipes'
import { queryToasts, renderPage } from '@/test/render'

const soup: Recipe = {
  id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 1,
  tags: ['vegan'],
}
const otherSoup: Recipe = {
  id: 'd0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 2,
}
const staleWarning = 'Dieses Rezept ist möglicherweise nicht aktuell.'
const loadingLabel = 'Rezept wird geladen …'

type ViewOptions = TestRecipeScopeOptions & {
  recipeId?: string
  /** Handlers that take precedence over the test scope's handlers. */
  serve?: Array<HttpHandler>
}

/**
 * Renders the reading view of one recipe at its URL. A ready collection is
 * loaded before the page renders, as the signed-in shell does for the
 * session's recipes.
 */
async function renderView({
  recipeId = soup.id,
  serve = [],
  ...scopeOptions
}: ViewOptions = {}) {
  const test = createTestRecipeScope({
    recipes: [soup, otherSoup],
    ...scopeOptions,
  })
  server.use(...serve)
  if (!scopeOptions.collection || scopeOptions.collection === 'ready')
    await test.scope.collection.preload()
  const page = await renderPage(
    <RecipeViewPage recipeId={recipeId} scope={test.scope} />,
    { path: `/${recipeId}` },
  )
  return { ...test, ...page }
}

/** Renders the reading view with props a test can switch later. */
async function renderSwitchableView(initial: {
  recipeId: string
  scope: RecipeScope
}) {
  const control: { show?: (next: typeof initial) => void } = {}
  function SwitchableView() {
    const [props, setProps] = useState(initial)
    control.show = setProps
    return <RecipeViewPage recipeId={props.recipeId} scope={props.scope} />
  }
  const page = await renderPage(<SwitchableView />, {
    path: `/${initial.recipeId}`,
  })
  return {
    ...page,
    show: (next: typeof initial) => act(() => control.show?.(next)),
  }
}

/**
 * Records the IDs of recipe requests and lets the next handler answer them.
 * Install it after the test scope, whose handlers would answer first.
 */
function recordRecipeLoads() {
  const ids: Array<string> = []
  const handler = http.get('*/api/recipes', ({ request }) => {
    ids.push(new URL(request.url).searchParams.get('id') ?? '')
  })
  return { handler, ids }
}

/**
 * Holds the requests for one recipe until `release()`, then answers them.
 * Install it after the test scope, whose handlers would answer first.
 */
function holdRecipeLoad(recipe: Recipe) {
  let resolve = () => {}
  const released = new Promise<void>((done) => {
    resolve = done
  })
  const handler = http.get('*/api/recipes', async ({ request }) => {
    if (new URL(request.url).searchParams.get('id') !== recipe.id) return
    await released
    return HttpResponse.json(recipe)
  })
  return { handler, release: () => act(() => resolve()) }
}

/** Answers every recipe request with an error. */
const failingRecipeLoads = http.get('*/api/recipes', () =>
  HttpResponse.json({ error: 'Fehler.' }, { status: 500 }),
)

/** Spies on route preloading; links rendered afterwards are recorded. */
function spyOnPreloading(router: {
  preloadRoute: (...args: never) => unknown
}) {
  return vi.spyOn(router, 'preloadRoute')
}

async function openRecipeActions(user: {
  click: (element: Element) => Promise<void>
}) {
  await user.click(screen.getByRole('button', { name: 'Weitere Aktionen' }))
  return screen.findByRole('menu')
}

async function selectRecipeAction(
  user: { click: (element: Element) => Promise<void> },
  name: string,
) {
  const menu = await openRecipeActions(user)
  await user.click(within(menu).getByRole('menuitem', { name }))
}

beforeEach(() => {
  // Chakra's menu positioning observes element sizes, which jsdom lacks.
  server.use(
    http.get('*/api/recipe-share', () =>
      HttpResponse.json({ enabled: false, token: null }),
    ),
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('RecipeViewPage', () => {
  describe('content', () => {
    it('shows all saved details and sanitizes formatted preparation', async () => {
      await renderView({
        recipes: [
          {
            ...soup,
            category: '11',
            cookingTime: '20 Min',
            difficulty: 'easy',
            hasImage: true,
            ingredients: [
              { amount: '2', name: 'Salz', unit: '7' },
              { amount: null, name: 'Wasser', unit: null },
            ],
            preparationTime: '10 Min',
            preparations:
              '<p><strong>Mischen</strong></p><ul><li>Kochen</li></ul><img src=x onerror=alert(1)><script>alert(1)</script>',
            rating: 4,
            restTime: '1 Stunde',
            servings: '4 Personen',
            source: 'Kochbuch',
            subtitle: 'Lecker',
            tags: ['vegan', 'schnell'],
          },
        ],
      })

      const title = screen.getByRole('heading', { name: 'Suppe' })
      expect(title).toBeVisible()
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
      expect(screen.getByText('(4 Personen)')).toHaveStyle({
        fontWeight: 'var(--chakra-font-weights-normal)',
      })
      const category = screen.getByText('Dips')
      const tags = screen.getByText('vegan').parentElement
      expect(category.parentElement).toBe(title.parentElement)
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
      const backLink = screen.getByRole('link', {
        name: 'Zurück zu den Rezepten',
      })
      expect(backLink).toHaveAttribute('href', '/')
      const image = screen.getByRole('img', { name: 'Suppe' })
      expect(image).toHaveAttribute(
        'src',
        `/api/recipe-image?id=${soup.id}&revision=1`,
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
      const editLink = screen.getByRole('link', { name: 'Bearbeiten' })
      const moreActions = screen.getByRole('button', {
        name: 'Weitere Aktionen',
      })
      expect(backLink.parentElement).toContainElement(editLink)
      const separator = backLink.previousElementSibling
      expect(separator).toHaveAttribute('role', 'separator')
      expect(separator).toHaveAttribute('aria-hidden', 'true')
      const splitButton = backLink.nextElementSibling
      expect(splitButton).not.toHaveAttribute('role', 'separator')
      expect(splitButton).toContainElement(editLink)
      expect(splitButton).toContainElement(moreActions)
      expect(editLink).toHaveAttribute('data-first')
      expect(moreActions).toHaveAttribute('data-last')
      for (const name of ['Drucken / PDF', 'Löschen'])
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    })

    it('shows a placeholder and positions available metadata above it', async () => {
      await renderView({
        recipes: [{ ...soup, difficulty: 'hard', hasImage: false, rating: 3 }],
      })

      const placeholder = screen.getByRole('img', { name: 'Suppe: kein Bild' })
      const stars = screen.getByRole('img', {
        name: 'Bewertung: 3 von 5 Sternen',
      })
      expect(placeholder).toContainHTML('<svg')
      expect(stars.parentElement?.nextElementSibling).toBe(placeholder)
      expect(stars.parentElement).toContainElement(screen.getByText('Schwer'))
      expect(screen.getByText('vegan')).toBeVisible()
    })

    it('shows tags near the title without a category', async () => {
      await renderView({ recipes: [{ ...soup, category: null }] })

      const title = screen.getByRole('heading', { name: 'Suppe' })
      const tag = screen.getByText('vegan')
      expect(tag).toBeVisible()
      expect(tag.parentElement?.parentElement).toBe(title.parentElement)
    })

    it('shows the category without tags', async () => {
      await renderView({ recipes: [{ ...soup, category: '11', tags: [] }] })

      const category = screen.getByText('Dips')
      expect(category).toBeVisible()
      expect(category.nextElementSibling).toBeNull()
    })

    it.each(['1 Blech', '12 Portionen', 'ca. 5 Gläser'])(
      'shows saved servings %s even without ingredients',
      async (servings) => {
        await renderView({ recipes: [{ ...soup, ingredients: [], servings }] })

        expect(
          screen.getByRole('heading', { name: `Zutaten (${servings})` }),
        ).toBeVisible()
        expect(screen.queryByRole('list')).not.toBeInTheDocument()
      },
    )

    it('shows ingredients without parentheses when servings are absent', async () => {
      await renderView({
        recipes: [
          {
            ...soup,
            ingredients: [{ amount: null, name: 'Salz', unit: null }],
          },
        ],
      })

      expect(screen.getByRole('heading', { name: 'Zutaten' })).toBeVisible()
    })

    it('omits empty tags and keeps a lone difficulty above the placeholder', async () => {
      await renderView({
        recipes: [
          {
            ...soup,
            category: null,
            difficulty: 'medium',
            rating: null,
            tags: [],
          },
        ],
      })

      const placeholder = screen.getByRole('img', { name: 'Suppe: kein Bild' })
      const difficulty = screen.getByText('Mittel')
      expect(difficulty.parentElement?.nextElementSibling).toBe(placeholder)
      expect(screen.queryByText('Tags:')).not.toBeInTheDocument()
      expect(screen.queryByText('0')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('img', { name: /Bewertung:/ }),
      ).not.toBeInTheDocument()
    })

    it.each([
      ['easy', 'Einfach', 'green'],
      ['medium', 'Mittel', 'yellow'],
      ['hard', 'Schwer', 'red'],
    ] as const)(
      'shows %s difficulty using the dashboard badge color',
      async (difficulty, label, palette) => {
        await renderView({ recipes: [{ ...soup, difficulty }] })

        expect(
          getComputedStyle(screen.getByText(label)).getPropertyValue(
            '--chakra-colors-color-palette-subtle',
          ),
        ).toBe(`var(--chakra-colors-${palette}-subtle)`)
      },
    )
  })

  describe('actions', () => {
    it('opens the browser print dialog for the cooking view', async () => {
      const print = vi.spyOn(window, 'print').mockImplementation(() => {})
      const { user } = await renderView({
        recipes: [
          {
            ...soup,
            category: '2',
            difficulty: 'easy',
            hasImage: true,
            rating: 4,
          },
        ],
      })
      expect(
        screen.queryByRole('button', { name: 'Drucken / PDF' }),
      ).not.toBeInTheDocument()

      await selectRecipeAction(user, 'Drucken / PDF')

      expect(print).toHaveBeenCalledOnce()
      for (const element of [
        screen.getByText('vegan'),
        screen.getByText('Einfach'),
        screen.getByRole('img', { name: 'Bewertung: 4 von 5 Sternen' }),
        screen.getByRole('img', { name: 'Suppe' }),
      ])
        expect(element.closest('[data-print-hide]')).toBeNull()
      for (const element of [
        screen.getByText('Suppen'),
        screen.getByRole('link', { name: 'Bearbeiten' }),
      ])
        expect(element.closest('[data-print-hide]')).not.toBeNull()
      // Sharing is separated from the recipe and left out of the print.
      const sharing = screen
        .getByRole('checkbox', { name: 'Rezept über Link teilen' })
        .closest('[data-print-hide]')
      expect(sharing?.querySelector('[role="separator"]')).not.toBeNull()
    })

    it('prepares the editor while the recipe is read', async () => {
      const { router, stream } = await renderView({ collection: 'loading' })
      const preloadRoute = spyOnPreloading(router)

      act(() => stream.deliver())

      expect(screen.getByRole('link', { name: 'Bearbeiten' })).toBeVisible()
      expect(preloadRoute).toHaveBeenCalledWith(
        expect.objectContaining({ params: { id: soup.id }, to: '/$id/edit' }),
      )
    })

    it('confirms deletion of only the selected recipe when names are identical', async () => {
      const { requests, router, serverRecipes, user } = await renderView({
        recipeId: otherSoup.id,
      })
      expect(screen.getByRole('link', { name: 'Bearbeiten' })).toHaveAttribute(
        'href',
        `/${otherSoup.id}/edit`,
      )

      await selectRecipeAction(user, 'Löschen')

      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveTextContent('Suppe')
      await waitFor(() =>
        expect(
          within(dialog).getByRole('button', { name: 'Abbrechen' }),
        ).toHaveFocus(),
      )
      expect(requests).toEqual([])

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Rezept endgültig löschen',
        }),
      )

      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      expect(router.state.location.search).toEqual({})
      expect(requests).toEqual([
        { method: 'DELETE', recipe: { id: otherSoup.id } },
      ])
      expect(serverRecipes()).toEqual([soup])
      expect(await screen.findByText('Rezept wurde gelöscht.')).toBeVisible()
    })

    it('reports a deletion that synchronization has not delivered yet as done', async () => {
      const test = createTestRecipeScope({ recipes: [soup, otherSoup] })
      await test.scope.collection.preload()
      test.stream.withholdConfirmations()
      const { router, user } = await renderPage(
        <RecipeViewPage recipeId={soup.id} scope={test.scope} />,
        { path: `/${soup.id}` },
      )

      await selectRecipeAction(user, 'Löschen')
      const dialog = await screen.findByRole('alertdialog')
      await user.click(
        within(dialog).getByRole('button', {
          name: 'Rezept endgültig löschen',
        }),
      )

      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      expect(await screen.findByText(syncPendingDeletedMessage)).toBeVisible()
      expect(screen.queryByText('Rezept wurde gelöscht.')).toBeNull()
      expect(screen.queryByText(/txId|konnte nicht gelöscht/)).toBeNull()
      expect(test.serverRecipes()).toEqual([otherSoup])
    })

    it('does not delete a recipe when its confirmation is cancelled', async () => {
      const { requests, user } = await renderView()
      await selectRecipeAction(user, 'Löschen')
      const dialog = await screen.findByRole('alertdialog')

      await user.click(
        within(dialog).getByRole('button', { name: 'Abbrechen' }),
      )

      await waitFor(() =>
        expect(dialog).toHaveAttribute('data-state', 'closed'),
      )
      expect(requests).toEqual([])
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Weitere Aktionen' }),
        ).toHaveFocus(),
      )
    })

    it('reports a failed deletion in the open dialog and retries it', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { router, serverRecipes, user } = await renderView()
      const deletions: Array<unknown> = []
      server.use(
        http.delete(
          '*/api/recipes',
          async ({ request }) => {
            deletions.push(await request.json())
            return HttpResponse.json({ error: 'Fehler.' }, { status: 500 })
          },
          { once: true },
        ),
      )
      await selectRecipeAction(user, 'Löschen')
      const dialog = await screen.findByRole('alertdialog')
      const confirm = within(dialog).getByRole('button', {
        name: 'Rezept endgültig löschen',
      })

      await user.click(confirm)

      const alert = await within(dialog).findByRole('alert')
      expect(alert).toHaveTextContent(
        'Das Rezept konnte nicht gelöscht werden.',
      )
      // The error sits above the dialog's actions.
      expect(
        alert.compareDocumentPosition(confirm) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(queryToasts()).toEqual([])
      expect(deletions).toEqual([{ id: soup.id }])
      expect(serverRecipes()).toContainEqual(soup)
      expect(router.state.location.pathname).toBe(`/${soup.id}`)
      // The recipe stays displayed behind the modal dialog.
      expect(
        screen.getByRole('heading', { hidden: true, level: 2, name: 'Suppe' }),
      ).toBeInTheDocument()

      // Confirming again retries; this time the test scope deletes it.
      await user.click(confirm)

      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      expect(serverRecipes()).not.toContainEqual(soup)
      expect(await screen.findByText('Rezept wurde gelöscht.')).toBeVisible()
    })

    it('clears a deletion error when the dialog is closed', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { serverRecipes, user } = await renderView()
      server.use(
        http.delete('*/api/recipes', () =>
          HttpResponse.json({ error: 'Fehler.' }, { status: 500 }),
        ),
      )
      await selectRecipeAction(user, 'Löschen')
      const dialog = await screen.findByRole('alertdialog')
      await user.click(
        within(dialog).getByRole('button', {
          name: 'Rezept endgültig löschen',
        }),
      )
      await within(dialog).findByRole('alert')

      await user.click(
        within(dialog).getByRole('button', { name: 'Abbrechen' }),
      )
      await waitFor(() =>
        expect(dialog).toHaveAttribute('data-state', 'closed'),
      )
      expect(serverRecipes()).toContainEqual(soup)

      await selectRecipeAction(user, 'Löschen')
      const reopened = await screen.findByRole('alertdialog')
      expect(within(reopened).queryByRole('alert')).toBeNull()
    })
  })

  describe('loading and verification', () => {
    it('shows live changes and reports when a recipe is deleted elsewhere', async () => {
      const { stream } = await renderView()
      expect(screen.getByRole('heading', { name: 'Suppe' })).toBeVisible()
      expect(screen.queryByText(/Quelle:/)).not.toBeInTheDocument()
      expect(screen.queryByText('Bewertung:')).not.toBeInTheDocument()
      expect(screen.queryByText('Einfach')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('img', { name: 'Suppe' }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('img', { name: 'Suppe: kein Bild' }),
      ).toBeVisible()

      act(() => stream.upsert({ ...soup, name: 'Geändert' }))

      expect(screen.getByRole('heading', { name: 'Geändert' })).toBeVisible()

      act(() => stream.remove(soup.id))

      expect(screen.getByRole('alert')).toHaveTextContent(
        'nicht mehr verfügbar',
      )
      expect(
        screen.getByRole('link', { name: 'Zurück zu den Rezepten' }),
      ).toHaveAttribute('href', '/')
    })

    it('reports an inaccessible recipe without rendering collection data', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      await renderView({
        serve: [
          http.get('*/api/recipes', () =>
            HttpResponse.json({ error: 'Nicht gefunden.' }, { status: 404 }),
          ),
        ],
        synced: false,
      })

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Das Rezept konnte nicht geladen werden.',
      )
      expect(
        screen.queryByRole('heading', { name: 'Suppe' }),
      ).not.toBeInTheDocument()
    })

    it('ignores a delayed recipe response after the scope and recipe change', async () => {
      const first = createTestRecipeScope({ recipes: [soup], synced: false })
      const second = createTestRecipeScope({
        recipes: [{ ...otherSoup, name: 'Anderes Rezept' }],
        synced: false,
      })
      const firstLoad = holdRecipeLoad(soup)
      server.use(firstLoad.handler)
      const { show } = await renderSwitchableView({
        recipeId: soup.id,
        scope: first.scope,
      })

      show({ recipeId: otherSoup.id, scope: second.scope })

      expect(
        await screen.findByRole('heading', { name: 'Anderes Rezept' }),
      ).toBeVisible()
      await firstLoad.release()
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
      const first = createTestRecipeScope({ recipes: [soup] })
      await first.scope.collection.preload()
      const second = createTestRecipeScope({ recipes: [soup], synced: false })
      const { show } = await renderSwitchableView({
        recipeId: soup.id,
        scope: first.scope,
      })
      expect(screen.getByRole('heading', { name: 'Suppe' })).toBeVisible()
      const secondLoad = holdRecipeLoad(soup)
      server.use(secondLoad.handler)

      show({ recipeId: soup.id, scope: second.scope })

      expect(
        screen.queryByRole('heading', { name: 'Suppe' }),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('status')).toHaveTextContent(loadingLabel)
      await secondLoad.release()
      expect(
        await screen.findByRole('heading', { name: 'Suppe' }),
      ).toBeVisible()
    })

    it('shows a synchronized recipe immediately without another request', async () => {
      const loads = recordRecipeLoads()
      await renderView({ serve: [loads.handler] })

      expect(screen.getByRole('heading', { name: 'Suppe' })).toBeVisible()
      expect(screen.queryByText(loadingLabel)).not.toBeInTheDocument()
      expect(loads.ids).toEqual([])
    })

    it('reports a recipe missing from the synchronized recipes as unavailable', async () => {
      const loads = recordRecipeLoads()
      await renderView({ recipes: [otherSoup], serve: [loads.handler] })

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Das Rezept wurde gelöscht oder ist nicht mehr verfügbar.',
      )
      expect(screen.queryByText(loadingLabel)).not.toBeInTheDocument()
      expect(loads.ids).toEqual([])
    })

    it('verifies a directly opened recipe before the first synchronization', async () => {
      const loads = recordRecipeLoads()
      const load = holdRecipeLoad(soup)
      await renderView({ serve: [loads.handler, load.handler], synced: false })

      expect(screen.getByRole('status')).toHaveTextContent(loadingLabel)
      expect(
        screen.getByRole('link', { name: 'Zurück zu den Rezepten' }),
      ).toBeVisible()
      await waitFor(() => expect(loads.ids).toEqual([soup.id]))
      await load.release()
      expect(
        await screen.findByRole('heading', { name: 'Suppe' }),
      ).toBeVisible()
    })

    it('offers a retry when a recipe request fails without a stream failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      let failures = 1
      const { user } = await renderView({
        serve: [
          http.get('*/api/recipes', () => {
            if (failures-- > 0)
              return HttpResponse.json({ error: 'Fehler.' }, { status: 500 })
          }),
        ],
        synced: false,
      })

      expect(
        await screen.findByText('Das Rezept konnte nicht geladen werden.'),
      ).toBeVisible()

      await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))

      expect(
        await screen.findByRole('heading', { name: 'Suppe' }),
      ).toBeVisible()
    })
  })

  describe('synchronization failures', () => {
    it('reports an initial synchronization failure instead of showing the recipe', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const test = createTestRecipeScope({
        collection: 'loading',
        recipes: [soup],
      })
      test.stream.fail()
      await renderPage(<RecipeViewPage recipeId={soup.id} scope={test.scope} />)

      expect(
        screen.getByText('Das Rezept kann nicht geladen werden.'),
      ).toBeVisible()
      expect(
        screen.queryByRole('heading', { name: 'Suppe' }),
      ).not.toBeInTheDocument()
    })

    it('shows a synchronized recipe with a stale warning during a stream failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { router, stream, user } = await renderView({
        collection: 'loading',
        serve: [failingRecipeLoads],
      })
      const preloadRoute = spyOnPreloading(router)

      act(() => {
        stream.deliver()
        stream.fail()
      })

      expect(screen.getByRole('heading', { name: 'Suppe' })).toBeVisible()
      expect(screen.getByText(staleWarning)).toBeVisible()
      const editLink = screen.getByRole('link', { name: 'Bearbeiten' })
      expect(editLink).toHaveAttribute('aria-disabled', 'true')
      // Preloading only fetches the editor's code; the link stays blocked.
      expect(preloadRoute).toHaveBeenCalledWith(
        expect.objectContaining({ to: '/$id/edit' }),
      )
      expect(
        screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
      ).toBeDisabled()
      const menu = await openRecipeActions(user)
      expect(
        within(menu).getByRole('menuitem', { name: 'Löschen' }),
      ).toHaveAttribute('aria-disabled', 'true')
      expect(
        within(menu).getByRole('menuitem', { name: 'Drucken / PDF' }),
      ).not.toHaveAttribute('aria-disabled')
      await user.click(within(menu).getByRole('menuitem', { name: 'Löschen' }))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('reports a missing recipe during a stream failure without claiming deletion', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const test = createTestRecipeScope({ recipes: [otherSoup] })
      await test.scope.collection.preload()
      test.stream.fail()
      await renderPage(<RecipeViewPage recipeId={soup.id} scope={test.scope} />)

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
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { stream, user } = await renderView()
      act(() => stream.fail())
      expect(screen.getByText(staleWarning)).toBeVisible()

      act(() => stream.recover())

      expect(screen.queryByText(staleWarning)).not.toBeInTheDocument()
      const menu = await openRecipeActions(user)
      expect(
        within(menu).getByRole('menuitem', { name: 'Löschen' }),
      ).not.toHaveAttribute('aria-disabled')
      await waitFor(() =>
        expect(
          screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
        ).toBeEnabled(),
      )
    })

    it('blocks a confirmed deletion from an already open dialog when synchronization fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { requests, stream, user } = await renderView()
      await selectRecipeAction(user, 'Löschen')
      const confirm = await screen.findByRole('button', {
        name: 'Rezept endgültig löschen',
      })

      act(() => stream.fail())
      await user.click(confirm)

      const dialog = screen.getByRole('alertdialog')
      expect(await within(dialog).findByText(syncBlockedMessage)).toBeVisible()
      expect(requests).toEqual([])
    })
  })
})
