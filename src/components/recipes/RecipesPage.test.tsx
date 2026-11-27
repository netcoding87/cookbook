// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipesPage } from './RecipesPage'
import { createRecipeScope } from '@/db/collections'

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  delete: vi.fn(),
  syncError: null as string | null,
}))

vi.mock('@tanstack/react-db', () => ({
  useLiveQuery: () => ({
    data: [
      { id: 'first', name: 'Suppe' },
      { id: 'second', name: 'Suppe' },
    ],
    isLoading: false,
    isError: false,
  }),
}))

vi.mock('@/db/collections', () => ({
  createRecipeScope: () => ({
    collection: { insert: mocks.insert, delete: mocks.delete },
    getSyncError: () => mocks.syncError,
    subscribeToSync: () => () => {},
  }),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mocks.syncError = null
})

function renderPage() {
  return render(
    <ChakraProvider value={defaultSystem}>
      <RecipesPage scope={createRecipeScope('test-session')} />
    </ChakraProvider>,
  )
}

describe('RecipesPage', () => {
  it('deletes only the selected recipe when names are identical', async () => {
    mocks.delete.mockReturnValue({
      isPersisted: { promise: Promise.resolve() },
    })
    renderPage()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Suppe löschen' })[1],
    )
    expect(mocks.delete).toHaveBeenCalledWith('second')
  })

  it('shows an error when saving fails and keeps the entered name', async () => {
    mocks.insert.mockImplementation(() => ({
      isPersisted: { promise: Promise.reject(new Error('offline')) },
    }))
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderPage()
    const input = screen.getByRole('textbox', { name: /Rezeptname/ })
    await userEvent.type(input, 'Suppe')
    await userEvent.click(
      screen.getByRole('button', { name: 'Rezept anlegen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('nicht angelegt')
    expect(input).toHaveValue('Suppe')
    consoleError.mockRestore()
  })

  it('shows a synchronization failure instead of an empty-list success', async () => {
    mocks.syncError = 'Synchronisierung fehlgeschlagen'
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Synchronisierung fehlgeschlagen',
      ),
    )
  })
})
