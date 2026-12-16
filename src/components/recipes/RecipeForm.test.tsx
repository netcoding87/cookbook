// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecipeForm } from './RecipeForm'
import { RecipeDraftContext } from './RecipeDraftContext'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeScope } from '@/db/collections'

vi.mock('@tanstack/react-router', () => ({
  useBlocker: () => {},
}))

vi.mock('./PreparationEditor', () => ({
  PreparationEditor: () => <p>Zubereitung</p>,
}))

const syncStatus = { failed: false, synced: true }
const scope = {
  getSyncStatus: () => syncStatus,
  subscribeToSync: () => () => {},
} as unknown as RecipeScope

afterEach(cleanup)

describe('RecipeForm closing actions', () => {
  it('places cancel before save, so save is rightmost on wide displays and on top on narrow displays', () => {
    render(
      <ChakraProvider value={defaultSystem}>
        <RecipeDraftContext.Provider
          value={{ current: null as RecipeDraft | null }}
        >
          <RecipeForm
            onCancel={vi.fn()}
            onSaved={vi.fn()}
            scope={scope}
            suggestions={[]}
          />
        </RecipeDraftContext.Provider>
      </ChakraProvider>,
    )
    const cancel = screen.getByRole('button', { name: 'Abbrechen' })
    const save = screen.getByRole('button', { name: 'Rezept speichern' })
    expect(cancel.parentElement).toBe(save.parentElement)
    expect(
      cancel.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(cancel.parentElement).toHaveStyle({
      flexDirection: 'column-reverse',
      justifyContent: 'flex-end',
    })
  })
})
