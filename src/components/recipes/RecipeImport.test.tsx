// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecipeImportSection } from './RecipeImport'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeScope } from '@/db/collections'
import type { RecipeImportResult } from '@/lib/recipe-import/model'
import { syncBlockedMessage } from '@/db/collections'
import {
  RecipeImportError,
  recipeImportErrorMessages,
} from '@/lib/recipe-import/model'

const mocks = vi.hoisted(() => {
  const state: { importShareToken?: string } = {}
  return { navigate: vi.fn(), state }
})

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mocks.navigate,
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { state: typeof mocks.state } }) => unknown
  }) => select({ location: { state: mocks.state } }),
}))

const link = 'https://www.example.com/rezepte/suppe'
const result: RecipeImportResult = {
  recipe: {
    name: 'Suppe',
    subtitle: null,
    tags: [],
    category: null,
    rating: null,
    difficulty: null,
    servings: null,
    preparationTime: null,
    cookingTime: null,
    restTime: null,
    ingredients: [],
    preparations: null,
    source: link,
  },
}

let syncStatus = { failed: false, synced: true }
const listeners = new Set<() => void>()
const importRecipe =
  vi.fn<(url: string, signal?: AbortSignal) => Promise<RecipeImportResult>>()
const scope = {
  importRecipe,
  getSyncStatus: () => syncStatus,
  subscribeToSync: (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
} as unknown as RecipeScope

function renderSection(cache = { current: null as RecipeDraft | null }) {
  const onImported = vi.fn()
  const setMessage = vi.fn()
  const { unmount } = render(
    <ChakraProvider value={defaultSystem}>
      <RecipeDraftContext.Provider value={cache}>
        <RecipeFeedbackContext.Provider value={{ message: '', setMessage }}>
          <RecipeImportSection onImported={onImported} scope={scope} />
        </RecipeFeedbackContext.Provider>
      </RecipeDraftContext.Provider>
    </ChakraProvider>,
  )
  return { cache, onImported, setMessage, unmount }
}

/** Declarations that apply to the element from the `md` breakpoint on. */
function mdStyle(element: Element) {
  const style: Record<string, string> = {}
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSMediaRule)) continue
      if (!rule.conditionText.includes('min-width: 48rem')) continue
      for (const inner of rule.cssRules) {
        if (!(inner instanceof CSSStyleRule)) continue
        if (!element.matches(inner.selectorText)) continue
        for (let index = 0; index < inner.style.length; index++) {
          const property = inner.style.item(index)
          style[property] = inner.style.getPropertyValue(property)
        }
      }
    }
  }
  return style
}

async function openForm() {
  await userEvent.click(
    screen.getByRole('button', { name: 'Aus Link importieren' }),
  )
}

async function submit(value: string) {
  const input = await screen.findByLabelText('Link zum Rezept')
  await userEvent.clear(input)
  if (value) await userEvent.type(input, value)
  await userEvent.click(screen.getByRole('button', { name: 'Importieren' }))
}

beforeEach(() => {
  syncStatus = { failed: false, synced: true }
  delete mocks.state.importShareToken
  mocks.navigate.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  listeners.clear()
})

describe('RecipeImportSection', () => {
  it('puts the question on its own line only on narrow displays', () => {
    renderSection()
    const question = screen.getByText('Rezept schon vorhanden?')
    expect(question).toHaveStyle({ display: 'block' })
    expect(mdStyle(question)).toMatchObject({ display: 'inline' })
    expect(
      screen.getByRole('button', { name: 'Aus Link importieren' }),
    ).toHaveStyle({ whiteSpace: 'nowrap' })
  })

  it('opens the import dialog and cancels without a request', async () => {
    renderSection()
    expect(screen.getByText(/Rezept schon vorhanden\?/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await openForm()
    expect(
      await screen.findByRole('dialog', {
        name: 'Rezept aus Link importieren',
      }),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(importRecipe).not.toHaveBeenCalled()
  })

  it('reports invalid links without a request', async () => {
    renderSection()
    await openForm()
    await submit('chefkoch.de/rezept')
    expect(
      await screen.findByText(
        'Bitte einen gültigen Link mit http:// oder https:// eingeben.',
      ),
    ).toBeInTheDocument()
    expect(importRecipe).not.toHaveBeenCalled()
  })

  it('shows progress and prevents a second import', async () => {
    let resolve: (value: RecipeImportResult) => void = () => {}
    importRecipe.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const { onImported } = renderSection()
    await openForm()
    await submit(link)
    const button = await screen.findByRole('button', {
      name: /Wird importiert/,
    })
    expect(button).toBeDisabled()
    expect(screen.getByLabelText('Link zum Rezept')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeEnabled()
    expect(importRecipe).toHaveBeenCalledTimes(1)
    resolve(result)
    await waitFor(() => expect(onImported).toHaveBeenCalled())
  })

  it.each([
    [
      'the cancel button',
      () => userEvent.click(screen.getByRole('button', { name: 'Abbrechen' })),
    ],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('cancels a running import with %s', async (_kind, close) => {
    let resolve: (value: RecipeImportResult) => void = () => {}
    importRecipe.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const { cache, onImported } = renderSection()
    await openForm()
    await submit(link)
    await screen.findByRole('button', { name: /Wird importiert/ })
    const signal = importRecipe.mock.calls[0][1]

    await close()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(signal?.aborted).toBe(true)
    resolve(result)
    await new Promise((done) => setTimeout(done, 0))
    expect(cache.current).toBeNull()
    expect(onImported).not.toHaveBeenCalled()

    await openForm()
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Importieren' }),
    ).toBeEnabled()
  })

  it('cancels a running import when the page is left', async () => {
    let resolve: (value: RecipeImportResult) => void = () => {}
    importRecipe.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const { cache, onImported, unmount } = renderSection()
    await openForm()
    await submit(link)
    await screen.findByRole('button', { name: /Wird importiert/ })
    const signal = importRecipe.mock.calls[0][1]

    unmount()
    expect(signal?.aborted).toBe(true)
    resolve(result)
    await new Promise((done) => setTimeout(done, 0))
    expect(cache.current).toBeNull()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('shows import errors inline and keeps the link for a retry', async () => {
    importRecipe.mockRejectedValueOnce(new RecipeImportError('unsupported'))
    const { onImported } = renderSection()
    await openForm()
    await submit(link)
    expect(
      await screen.findByText(
        'Auf dieser Seite wurde kein Rezept gefunden, das importiert werden kann.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Link zum Rezept')).toHaveValue(link)
    expect(onImported).not.toHaveBeenCalled()

    importRecipe.mockResolvedValueOnce(result)
    await userEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
  })

  it('shows a general message for unexpected failures', async () => {
    importRecipe.mockRejectedValue(new TypeError('boom'))
    renderSection()
    await openForm()
    await submit(link)
    expect(
      await screen.findByText('Das Rezept konnte nicht importiert werden.'),
    ).toBeInTheDocument()
  })

  it('fills the form, closes, and allows further links', async () => {
    importRecipe.mockResolvedValue(result)
    const { cache, onImported, setMessage } = renderSection()
    await openForm()
    await submit(`  ${link} `)
    await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
    expect(importRecipe).toHaveBeenCalledWith(link, expect.any(AbortSignal))
    expect(cache.current?.draft.name).toBe('Suppe')
    expect(setMessage).toHaveBeenCalledWith('')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(mocks.navigate).not.toHaveBeenCalled()

    const first = cache.current
    await openForm()
    expect(
      (
        await screen.findByLabelText<HTMLInputElement>('Link zum Rezept')
      ).value.trim(),
    ).toBe(link)
    importRecipe.mockResolvedValue({
      recipe: { ...result.recipe, name: 'Eintopf' },
    })
    const confirm = vi.spyOn(window, 'confirm')
    await submit('https://www.example.com/eintopf')
    await waitFor(() => expect(onImported).toHaveBeenCalledTimes(2))
    expect(confirm).not.toHaveBeenCalled()
    expect(cache.current).not.toBe(first)
    expect(cache.current?.draft.name).toBe('Eintopf')
  })

  it('keeps an edited form when replacing is declined', async () => {
    importRecipe.mockResolvedValue(result)
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const cache = { current: null as RecipeDraft | null }
    const { onImported } = renderSection(cache)
    await openForm()
    await submit(link)
    await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
    const edited = {
      ...cache.current!,
      draft: { ...cache.current!.draft, name: 'Meine Suppe' },
    }
    cache.current = edited
    await openForm()
    await submit(link)
    await waitFor(() => expect(window.confirm).toHaveBeenCalled())
    expect(onImported).toHaveBeenCalledTimes(1)
    expect(cache.current).toBe(edited)
  })

  it('blocks imports during a synchronization failure', async () => {
    syncStatus = { failed: true, synced: true }
    renderSection()
    await openForm()
    expect(await screen.findByText(syncBlockedMessage)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Importieren' })).toBeDisabled()
    expect(importRecipe).not.toHaveBeenCalled()
  })

  describe('shared recipe from history state', () => {
    const token = 'A'.repeat(43)

    it('clears the token from the entry and imports the shared recipe', async () => {
      mocks.state.importShareToken = token
      importRecipe.mockResolvedValue(result)
      const { onImported } = renderSection()
      expect(
        screen.getByText('Das geteilte Rezept wird übernommen …'),
      ).toBeInTheDocument()
      await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/new',
        replace: true,
        state: {},
      })
      expect(JSON.stringify(mocks.navigate.mock.calls)).not.toContain(token)
      expect(importRecipe).toHaveBeenCalledWith(
        `${window.location.origin}/share/${token}`,
        expect.any(AbortSignal),
      )
      expect(screen.queryByLabelText('Link zum Rezept')).not.toBeInTheDocument()
      expect(
        screen.queryByText('Das geteilte Rezept wird übernommen …'),
      ).not.toBeInTheDocument()
    })

    it('shows failures with a retry and keeps the link out of the field', async () => {
      mocks.state.importShareToken = token
      importRecipe.mockRejectedValueOnce(
        new RecipeImportError('share-unavailable'),
      )
      const { onImported } = renderSection()
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(
        recipeImportErrorMessages['share-unavailable'],
      )

      importRecipe.mockResolvedValueOnce(result)
      await userEvent.click(
        screen.getByRole('button', { name: 'Erneut versuchen' }),
      )
      await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
      expect(importRecipe).toHaveBeenCalledTimes(2)
      await openForm()
      expect(screen.getByLabelText('Link zum Rezept')).toHaveValue('')
    })
  })
})
