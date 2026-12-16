// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipeEditorPage } from './RecipeEditorPage'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import { RecipeOverviewSearchContext } from './RecipeOverviewSearchContext'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeScope } from '@/db/collections'

const mocks = vi.hoisted(() => {
  const formMounts: Array<string | undefined> = []
  const imported: { current: (() => void) | null } = { current: null }
  return { formMounts, imported }
})

vi.mock('@tanstack/react-db', () => ({
  useLiveQuery: () => ({ data: [], isError: false }),
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useNavigate: () => vi.fn(),
}))

vi.mock('./RecipeForm', async () => {
  const { useContext, useState } = await import('react')
  const { RecipeDraftContext: Context } = await import('./RecipeDraftContext')
  return {
    RecipeForm: () => {
      const cache = useContext(Context)
      const [name] = useState(() => {
        const value = cache?.current?.draft.name
        mocks.formMounts.push(value)
        return value
      })
      return <p>Formular: {name ?? 'leer'}</p>
    },
  }
})

vi.mock('./RecipeImport', () => ({
  RecipeImportSection: ({
    onImported,
    photoImportEnabled,
  }: {
    onImported: () => void
    photoImportEnabled?: boolean
  }) => {
    mocks.imported.current = onImported
    return <p>Importbereich{photoImportEnabled ? ' mit Foto-Import' : ''}</p>
  },
}))

const syncStatus = { failed: false, synced: true }
const scope = {
  collection: {},
  getSyncStatus: () => syncStatus,
  loadRecipe: vi.fn(() => new Promise(() => {})),
  subscribeToSync: () => () => {},
} as unknown as RecipeScope

function renderEditor(recipeId?: string, photoImportEnabled = false) {
  const cache = { current: null as RecipeDraft | null }
  render(
    <ChakraProvider value={defaultSystem}>
      <RecipeDraftContext.Provider value={cache}>
        <RecipeOverviewSearchContext.Provider value={{ current: {} }}>
          <RecipeFeedbackContext.Provider
            value={{ message: '', setMessage: vi.fn() }}
          >
            <RecipeEditorPage
              photoImportEnabled={photoImportEnabled}
              recipeId={recipeId}
              scope={scope}
            />
          </RecipeFeedbackContext.Provider>
        </RecipeOverviewSearchContext.Provider>
      </RecipeDraftContext.Provider>
    </ChakraProvider>,
  )
  return cache
}

afterEach(() => {
  cleanup()
  mocks.formMounts.length = 0
  mocks.imported.current = null
})

describe('RecipeEditorPage import section', () => {
  it('offers the import above the form for a new recipe', () => {
    renderEditor()
    const section = screen.getByText('Importbereich')
    const form = screen.getByText('Formular: leer')
    expect(
      section.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('remounts the form with the imported draft', () => {
    const cache = renderEditor()
    cache.current = {
      ...({} as RecipeDraft),
      draft: { name: 'Suppe' } as RecipeDraft['draft'],
    }
    act(() => mocks.imported.current?.())
    expect(screen.getByText('Formular: Suppe')).toBeInTheDocument()
    expect(mocks.formMounts).toEqual([undefined, 'Suppe'])
  })

  it('passes the photo import availability to the import section', () => {
    renderEditor(undefined, true)
    expect(
      screen.getByText('Importbereich mit Foto-Import'),
    ).toBeInTheDocument()
  })

  it('does not offer any import when editing a recipe', () => {
    renderEditor('recipe-1', true)
    expect(screen.queryByText(/Importbereich/)).not.toBeInTheDocument()
  })
})
