// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { useContext, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipeEditorPage } from './RecipeEditorPage'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'
import type { RecipeOverviewSearch } from '@/lib/recipe-overview-search'
import { syncPendingSavedMessage } from '@/db/collections'
import { server } from '@/test/msw/server'
import { stubNodeFormData } from '@/test/node-form-data'
import { createTestRecipeScope } from '@/test/recipes'
import { renderPage } from '@/test/render'

vi.mock('jodit-react', async () => {
  const React = await import('react')
  return {
    default: ({
      value,
      onChange,
    }: {
      value?: string
      onChange?: (value: string) => void
    }) =>
      React.createElement('div', {
        'aria-label': 'Zubereitung',
        'aria-multiline': 'true',
        className: 'jodit-wysiwyg',
        contentEditable: true,
        dangerouslySetInnerHTML: { __html: value ?? '' },
        onInput: (event: React.FormEvent<HTMLDivElement>) =>
          onChange?.(event.currentTarget.innerHTML),
        role: 'textbox',
      }),
  }
})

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
const savedFeedback = 'Rezept erfolgreich gespeichert.'
const syncBlocked =
  'Rezepte werden gerade nicht synchronisiert. Änderungen sind vorübergehend nicht möglich.'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
})

/** Shows the session feedback, which the signed-in shell displays. */
function FeedbackMessage() {
  const feedback = useContext(RecipeFeedbackContext)
  return <p>Rückmeldung: {feedback?.message}</p>
}

/**
 * Records what the recipe API received besides the recipe itself: the
 * loaded ID, the expected revision and the image change. The handlers
 * return nothing, so the test scope's handlers still answer.
 */
function recordRecipeApi() {
  const calls: Array<{
    method: string
    id?: string
    expectedRevision?: number
    imageAction?: string
    image?: File
  }> = []
  server.use(
    http.get('*/api/recipes', ({ request }) => {
      calls.push({
        method: 'GET',
        id: new URL(request.url).searchParams.get('id') ?? undefined,
      })
    }),
    ...[http.post, http.put].map((method) =>
      method('*/api/recipes', async ({ request }) => {
        const form = await request.clone().formData()
        const image = form.get('image')
        calls.push({
          method: request.method,
          expectedRevision: form.has('expectedRevision')
            ? Number(form.get('expectedRevision'))
            : undefined,
          imageAction: String(form.get('imageAction')),
          image: typeof image === 'string' ? undefined : (image ?? undefined),
        })
      }),
    ),
  )
  return calls
}

function stubObjectUrls(url: string) {
  Object.assign(URL, {
    createObjectURL: vi.fn(() => url),
    revokeObjectURL: vi.fn(),
  })
}

async function renderEditor({
  draft,
  overviewSearch,
  recipeId,
  scope,
}: {
  draft?: RecipeDraft | null
  overviewSearch?: RecipeOverviewSearch
  recipeId?: string
  scope: RecipeScope
}) {
  return renderPage(
    <>
      <RecipeEditorPage recipeId={recipeId} scope={scope} />
      <FeedbackMessage />
    </>,
    {
      draft,
      overviewSearch,
      path: recipeId ? `/${recipeId}/edit` : '/new',
    },
  )
}

/**
 * Fails the stream of a session whose recipes were already synchronized.
 * Failing before the first subscription would be undone by the stream's
 * initial delivery, which reports a synchronized state.
 */
async function failAfterFirstDelivery(
  scope: RecipeScope,
  stream: ReturnType<typeof createTestRecipeScope>['stream'],
) {
  await scope.collection.preload()
  stream.fail()
}

function nameField() {
  return screen.getByRole('textbox', { name: /Rezeptname/ })
}

describe('RecipeEditorPage import section', () => {
  it('offers the import above the form for a new recipe', async () => {
    const { scope } = createTestRecipeScope()
    await renderEditor({ scope })

    const section = screen.getByRole('button', { name: 'Aus Link importieren' })
    expect(
      section.compareDocumentPosition(nameField()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('remounts the form with the imported draft', async () => {
    const { scope } = createTestRecipeScope()
    server.use(
      http.post('*/api/recipe-import', () =>
        HttpResponse.json({ recipe: { name: 'Importierte Suppe' } }),
      ),
    )
    const { draft, user } = await renderEditor({ scope })
    expect(nameField()).toHaveValue('')

    await user.click(
      screen.getByRole('button', { name: 'Aus Link importieren' }),
    )
    await user.type(
      await screen.findByRole('textbox', { name: 'Link zum Rezept' }),
      'https://example.org/suppe',
    )
    await user.click(screen.getByRole('button', { name: 'Importieren' }))

    await waitFor(() => expect(nameField()).toHaveValue('Importierte Suppe'))
    expect(draft.current?.draft.name).toBe('Importierte Suppe')
  })

  it('passes the photo import availability to the import section', async () => {
    const { scope } = createTestRecipeScope()
    await renderPage(<RecipeEditorPage photoImportEnabled scope={scope} />, {
      path: '/new',
    })

    expect(
      screen.getByRole('button', { name: 'aus Foto importieren' }),
    ).toBeVisible()
  })

  it('does not offer any import when editing a recipe', async () => {
    const { scope } = createTestRecipeScope({ recipes: [soup] })
    await renderPage(
      <RecipeEditorPage photoImportEnabled recipeId={soup.id} scope={scope} />,
      { path: `/${soup.id}/edit` },
    )

    expect(
      await screen.findByRole('textbox', { name: /Rezeptname/ }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: /importieren/i }),
    ).not.toBeInTheDocument()
  })
})

describe('RecipeEditorPage loading and saving', () => {
  it('shows a spinner instead of the form while the edited recipe loads', async () => {
    const { scope } = createTestRecipeScope({ recipes: [soup] })
    let releaseLoad: () => void = () => {}
    const loadReleased = new Promise<void>((resolve) => {
      releaseLoad = resolve
    })
    server.use(
      http.get('*/api/recipes', async () => {
        await loadReleased
        return HttpResponse.json(soup)
      }),
    )
    await renderEditor({ recipeId: soup.id, scope })

    expect(screen.getByRole('status')).toHaveTextContent(
      'Rezept wird geladen …',
    )
    expect(
      screen.queryByRole('textbox', { name: /Rezeptname/ }),
    ).not.toBeInTheDocument()

    releaseLoad()

    expect(
      await screen.findByRole('textbox', { name: /Rezeptname/ }),
    ).toBeVisible()
    expect(screen.queryByText('Rezept wird geladen …')).not.toBeInTheDocument()
  })

  it('creates a minimal recipe and returns to the list only after persistence', async () => {
    const { requests, scope, serverRecipes } = createTestRecipeScope()
    const { router, user } = await renderEditor({ scope })

    await user.type(nameField(), 'Suppe')
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(router.state.location.search).toEqual({})
    expect(requests).toEqual([
      {
        method: 'POST',
        recipe: expect.objectContaining({
          name: 'Suppe',
          rating: null,
          difficulty: null,
          ingredients: [],
        }),
      },
    ])
    expect(serverRecipes()).toEqual([
      expect.objectContaining({ name: 'Suppe', hasImage: false }),
    ])
    expect(screen.getByText(`Rückmeldung: ${savedFeedback}`)).toBeVisible()
  })

  it.each([
    ['a new recipe', undefined, '/', 'Gulasch'],
    ['an edited recipe', soup.id, `/${soup.id}`, 'Suppe Gulasch'],
  ])(
    'reports %s that synchronization has not delivered yet as stored',
    async (_name, recipeId, target, storedName) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { scope, serverRecipes, stream } = createTestRecipeScope({
        recipes: [soup],
      })
      stream.withholdConfirmations()
      const { draft, router, user } = await renderEditor({ recipeId, scope })

      const name = await screen.findByRole('textbox', { name: /Rezeptname/ })
      await user.clear(name)
      await user.type(name, storedName)
      await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

      await waitFor(() => expect(router.state.location.pathname).toBe(target))
      expect(
        screen.getByText(`Rückmeldung: ${syncPendingSavedMessage}`),
      ).toBeVisible()
      expect(screen.queryByText(/txId/i)).not.toBeInTheDocument()
      expect(
        screen.queryByText(/konnte nicht gespeichert|Die Änderung wurde/),
      ).not.toBeInTheDocument()
      // The editor was left and its draft discarded: nothing to save again.
      expect(draft.current).toBeNull()
      expect(serverRecipes()).toContainEqual(
        expect.objectContaining({ name: storedName }),
      )
    },
  )

  it('shows the loading state on the save button while saving', async () => {
    const { requests, scope } = createTestRecipeScope()
    let releaseSave: () => void = () => {}
    const saveReleased = new Promise<void>((resolve) => {
      releaseSave = resolve
    })
    // Holds the request, then lets the test scope persist it.
    server.use(http.post('*/api/recipes', () => saveReleased))
    const { router, user } = await renderEditor({ scope })

    await user.type(nameField(), 'Suppe')
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    const saving = await screen.findByRole('button', { name: 'Speichern …' })
    expect(saving).toHaveAttribute('data-loading')
    expect(saving).toBeDisabled()
    expect(router.state.location.pathname).toBe('/new')

    releaseSave()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(requests).toHaveLength(1)
  })

  it('returns to the overview with the selections remembered for the session', async () => {
    const remembered: RecipeOverviewSearch = {
      tag: ['vegan'],
      sort: 'rating-desc',
    }
    const { scope } = createTestRecipeScope()

    const cancelled = await renderEditor({ overviewSearch: remembered, scope })
    await cancelled.user.click(
      screen.getByRole('button', { name: 'Abbrechen' }),
    )
    expect(cancelled.router.state.location.pathname).toBe('/')
    expect(cancelled.router.state.location.search).toEqual(remembered)
    cancelled.unmount()

    const saved = await renderEditor({ overviewSearch: remembered, scope })
    await saved.user.type(nameField(), 'Neu')
    await saved.user.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() => expect(saved.router.state.location.pathname).toBe('/'))
    expect(saved.router.state.location.search).toEqual(remembered)
  })

  it('returns to the reading view after saving or cancelling an edit', async () => {
    const { scope } = createTestRecipeScope({ recipes: [soup, otherSoup] })

    const first = await renderEditor({ recipeId: soup.id, scope })
    await screen.findByRole('textbox', { name: /Rezeptname/ })
    await first.user.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() =>
      expect(first.router.state.location.pathname).toBe(`/${soup.id}`),
    )
    expect(screen.getByText(`Rückmeldung: ${savedFeedback}`)).toBeVisible()
    first.unmount()

    const second = await renderEditor({ recipeId: otherSoup.id, scope })
    await screen.findByRole('textbox', { name: /Rezeptname/ })
    await second.user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(second.router.state.location.pathname).toBe(`/${otherSoup.id}`)
  })

  it('asks once before discarding an edited recipe', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { scope } = createTestRecipeScope({ recipes: [soup] })
    const { router, user } = await renderEditor({ recipeId: soup.id, scope })
    const name = await screen.findByRole('textbox', { name: /Rezeptname/ })

    await user.type(name, ' geändert')
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(router.state.location.pathname).toBe(`/${soup.id}/edit`)
    expect(name).toHaveValue('Suppe geändert')

    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    // The navigation blocker does not ask a second time.
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/${soup.id}`),
    )
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('bases an edit on the freshly loaded revision even when the session is synchronized', async () => {
    const { requests, scope, serverRecipes } = createTestRecipeScope({
      recipes: [soup],
    })
    // The server already holds a newer revision the stream has not delivered.
    Object.assign(serverRecipes()[0], { revision: 3 })
    const api = recordRecipeApi()
    const { user } = await renderEditor({ recipeId: soup.id, scope })

    const name = await screen.findByRole('textbox', { name: /Rezeptname/ })
    expect(scope.getSyncStatus().synced).toBe(true)
    expect(api).toEqual([{ method: 'GET', id: soup.id }])
    await user.clear(name)
    await user.type(name, 'Aktuelle Suppe')
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    await waitFor(() =>
      expect(api.at(-1)).toMatchObject({
        method: 'PUT',
        expectedRevision: 3,
        imageAction: 'keep',
      }),
    )
    expect(requests).toEqual([
      {
        method: 'PUT',
        recipe: expect.objectContaining({ name: 'Aktuelle Suppe' }),
      },
    ])
  })

  it('reopens the saved recipe at its current revision for a second edit', async () => {
    const { scope, serverRecipes } = createTestRecipeScope({
      recipes: [soup],
    })
    const api = recordRecipeApi()

    const first = await renderEditor({ recipeId: soup.id, scope })
    const name = await screen.findByRole('textbox', { name: /Rezeptname/ })
    await first.user.clear(name)
    await first.user.type(name, 'Erste Änderung')
    await first.user.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() =>
      expect(first.router.state.location.pathname).toBe(`/${soup.id}`),
    )
    // Saving clears the session's draft memory.
    const draft = first.draft.current
    expect(draft).toBeNull()
    first.unmount()

    const second = await renderEditor({ draft, recipeId: soup.id, scope })
    const reopenedName = await screen.findByRole('textbox', {
      name: /Rezeptname/,
    })
    expect(reopenedName).toHaveValue('Erste Änderung')
    await second.user.clear(reopenedName)
    await second.user.type(reopenedName, 'Zweite Änderung')
    await second.user.click(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    )
    await waitFor(() =>
      expect(second.router.state.location.pathname).toBe(`/${soup.id}`),
    )

    expect(api.filter((call) => call.method === 'PUT')).toEqual([
      expect.objectContaining({ expectedRevision: 1 }),
      expect.objectContaining({ expectedRevision: 2 }),
    ])
    expect(serverRecipes()).toEqual([
      expect.objectContaining({ name: 'Zweite Änderung', revision: 3 }),
    ])
  })
})

describe('RecipeEditorPage unsaved drafts', () => {
  it('retains the complete draft on image errors and conflicts and confirms reload', async () => {
    stubObjectUrls('blob:test')
    await stubNodeFormData()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    const { scope, stream } = createTestRecipeScope({ recipes: [soup] })
    server.use(
      http.put(
        '*/api/recipes',
        () =>
          HttpResponse.json(
            { error: 'Ungültiges Rezeptbild.' },
            { status: 400 },
          ),
        { once: true },
      ),
    )
    const api = recordRecipeApi()
    const { user } = await renderEditor({ recipeId: soup.id, scope })

    await user.clear(await screen.findByRole('textbox', { name: /Rezeptname/ }))
    await user.type(nameField(), 'Entwurf')
    const image = new File(['bad'], 'invalid.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Rezeptbild'), image)
    expect(
      await screen.findByAltText('Vorschau des Rezeptbildes'),
    ).toHaveAttribute('src', 'blob:test')
    expect(
      screen.queryByText('Bild hierher ziehen oder durchsuchen'),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bild ändern' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Bild entfernen' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))
    expect(await screen.findByText('Ungültiges Rezeptbild.')).toBeVisible()

    // Another device saves a newer revision in the meantime.
    act(() => stream.upsert({ ...soup, name: 'Gespeichert', revision: 2 }))
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    expect(await screen.findByText(/zwischenzeitlich/)).toBeVisible()
    expect(nameField()).toHaveValue('Entwurf')
    const saves = api.filter((call) => call.method === 'PUT')
    expect(saves).toHaveLength(2)
    expect(saves[1]).toMatchObject({
      expectedRevision: 1,
      imageAction: 'replace',
    })
    expect(saves[1].image?.name).toBe('invalid.png')
    expect(await saves[1].image?.text()).toBe('bad')

    await user.click(
      screen.getByRole('button', { name: 'Gespeicherte Version neu laden' }),
    )
    expect(api.filter((call) => call.method === 'GET')).toHaveLength(1)
    expect(nameField()).toHaveValue('Entwurf')

    await user.click(
      screen.getByRole('button', { name: 'Gespeicherte Version neu laden' }),
    )
    await waitFor(() => expect(nameField()).toHaveValue('Gespeichert'))
    expect(
      screen.queryByAltText('Vorschau des Rezeptbildes'),
    ).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('blocks in-app navigation but not browser unload for an unsaved draft', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { scope } = createTestRecipeScope()
    const { router, user } = await renderEditor({ scope })

    await user.type(nameField(), 'Entwurf')
    act(() => {
      void router.navigate({ to: '/' })
    })

    expect(router.state.location.pathname).toBe('/new')
    expect(nameField()).toHaveValue('Entwurf')
    expect(confirm).toHaveBeenCalledOnce()

    const unload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(unload)
    expect(unload.defaultPrevented).toBe(false)
    expect(confirm).toHaveBeenCalledOnce()
  })

  it('restores a draft after session revalidation without carrying it to a new session', async () => {
    type Session = 'a' | 'check' | 'a-again' | 'b'
    // A revalidated session keeps its draft memory; a new one starts empty.
    const drafts = { a: { current: null }, b: { current: null } }
    const scopes = {
      a: createTestRecipeScope().scope,
      'a-again': createTestRecipeScope().scope,
      b: createTestRecipeScope().scope,
    }
    const show: { current: (session: Session) => void } = {
      current: () => {},
    }
    function SignedInSession() {
      const [session, setSession] = useState<Session>('a')
      show.current = setSession
      if (session === 'check') return <div>Session check</div>
      return (
        <RecipeDraftContext.Provider
          key={session}
          value={session === 'b' ? drafts.b : drafts.a}
        >
          <RecipeEditorPage scope={scopes[session]} />
        </RecipeDraftContext.Provider>
      )
    }
    const { user } = await renderPage(<SignedInSession />, { path: '/new' })

    await user.type(nameField(), 'Entwurf')
    act(() => show.current('check'))
    expect(screen.getByText('Session check')).toBeVisible()
    act(() => show.current('a-again'))
    expect(nameField()).toHaveValue('Entwurf')

    act(() => show.current('b'))
    expect(nameField()).toHaveValue('')
  })
})

describe('RecipeEditorPage synchronization failures', () => {
  it('blocks a new recipe during a synchronization failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { scope, stream } = createTestRecipeScope({ recipes: [soup] })
    await failAfterFirstDelivery(scope, stream)
    await renderPage(<RecipeEditorPage scope={scope} />, { path: '/new' })

    expect(
      screen.getByText('Es kann gerade kein Rezept angelegt werden.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('textbox', { name: 'Rezeptname' }),
    ).not.toBeInTheDocument()
  })

  it('blocks a new edit session via direct navigation during a synchronization failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { scope, stream } = createTestRecipeScope({ recipes: [soup] })
    await failAfterFirstDelivery(scope, stream)
    await renderEditor({ recipeId: soup.id, scope })

    expect(
      screen.getByText('Das Rezept kann gerade nicht bearbeitet werden.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('textbox', { name: 'Rezeptname' }),
    ).not.toBeInTheDocument()
  })

  it('keeps an open draft locally editable while saving is disabled, without saving on recovery', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { requests, scope, stream } = createTestRecipeScope({
      recipes: [soup],
    })
    await failAfterFirstDelivery(scope, stream)
    server.use(
      http.get('*/api/recipes', () =>
        HttpResponse.json({ error: 'Fehler.' }, { status: 500 }),
      ),
    )
    await renderEditor({
      draft: {
        recipe: soup,
        initial: soup,
        draft: { ...soup, name: 'Suppe neu' },
        image: { action: 'keep' },
        tag: '',
        error: '',
        conflict: false,
        pending: false,
      },
      recipeId: soup.id,
      scope,
    })

    const name = await screen.findByRole('textbox', { name: 'Rezeptname' })
    expect(name).toHaveValue('Suppe neu')
    fireEvent.change(name, { target: { value: 'Suppe lokal' } })
    expect(name).toHaveValue('Suppe lokal')
    expect(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    ).toBeDisabled()

    act(() => stream.recover())

    expect(
      screen.getByRole('button', { name: 'Rezept speichern' }),
    ).toBeEnabled()
    expect(requests).toEqual([])
  })

  it('prevents direct form submission during a synchronization failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { requests, scope, stream } = createTestRecipeScope()
    const recipe: Recipe = { id: crypto.randomUUID(), name: '' }
    await renderEditor({
      draft: {
        recipe: undefined,
        initial: recipe,
        draft: { ...recipe, name: 'Entwurf' },
        image: { action: 'keep' },
        tag: '',
        error: '',
        conflict: false,
        pending: false,
      },
      scope,
    })
    const name = await screen.findByRole('textbox', { name: 'Rezeptname' })
    act(() => stream.fail())

    const form = name.closest('form')
    if (!form) throw new Error('Form not found')
    fireEvent.submit(form)

    expect(await screen.findByText(syncBlocked)).toBeVisible()
    expect(requests).toEqual([])
    expect(name).toHaveValue('Entwurf')
  })
})
