// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecipeImportSection } from './RecipeImport'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeScope } from '@/db/collections'
import type { RecipeImportResult } from '@/lib/recipe-import/model'
import { syncBlockedMessage } from '@/db/collections'
import { downscalePhoto } from '@/lib/recipe-import/photo-downscale'
import {
  RecipeImportError,
  recipeImportErrorMessages,
} from '@/lib/recipe-import/model'

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { state: object } }) => unknown
  }) => select({ location: { state: {} } }),
}))
vi.mock('@/lib/recipe-import/photo-downscale', () => ({
  downscalePhoto: vi.fn(),
}))

const result: RecipeImportResult = {
  recipe: {
    name: 'Apfelkuchen',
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
    source: null,
  },
}

let syncStatus = { failed: false, synced: true }
const importRecipe = vi.fn()
const importRecipePhoto =
  vi.fn<(photo: Blob, signal?: AbortSignal) => Promise<RecipeImportResult>>()
const scope = {
  importRecipe,
  importRecipePhoto,
  getSyncStatus: () => syncStatus,
  subscribeToSync: () => () => {},
} as unknown as RecipeScope

const photo = new File(['photo'], 'rezept.jpg', { type: 'image/jpeg' })
const scaled = new Blob(['scaled'], { type: 'image/jpeg' })

function renderSection(photoImportEnabled = true) {
  const onImported = vi.fn()
  const cache = { current: null as RecipeDraft | null }
  const { unmount } = render(
    <ChakraProvider value={defaultSystem}>
      <RecipeDraftContext.Provider value={cache}>
        <RecipeFeedbackContext.Provider
          value={{ message: '', setMessage: vi.fn() }}
        >
          <RecipeImportSection
            onImported={onImported}
            photoImportEnabled={photoImportEnabled}
            scope={scope}
          />
        </RecipeFeedbackContext.Provider>
      </RecipeDraftContext.Provider>
    </ChakraProvider>,
  )
  return { cache, onImported, unmount }
}

async function openDialog() {
  await userEvent.click(
    screen.getByRole('button', { name: 'aus Foto importieren' }),
  )
  return screen.findByRole('dialog', { name: 'Rezept aus Foto importieren' })
}

function fileInputs(dialog: HTMLElement) {
  const inputs = [
    ...dialog.querySelectorAll<HTMLInputElement>('input[type=file]'),
  ]
  const camera = inputs.find((input) => input.hasAttribute('capture'))
  const picker = inputs.find((input) => !input.hasAttribute('capture'))
  if (!camera || !picker) throw new Error('Photo inputs are missing')
  return { camera, picker }
}

beforeEach(() => {
  syncStatus = { failed: false, synced: true }
  vi.mocked(downscalePhoto).mockResolvedValue(scaled)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('photo import', () => {
  it('is not offered without a configured recognition service', () => {
    renderSection(false)
    expect(screen.getByText(/Rezept schon vorhanden\?/)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'aus Foto importieren' }),
    ).not.toBeInTheDocument()
  })

  it('opens a dialog with camera and file actions and a privacy note', async () => {
    renderSection()
    const dialog = await openDialog()
    expect(
      screen.getByRole('button', { name: 'Foto aufnehmen' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Foto auswählen' }),
    ).toBeInTheDocument()
    expect(dialog).toHaveTextContent(
      'Das Foto wird zur Texterkennung an einen Erkennungsdienst gesendet und nicht gespeichert.',
    )
    const { camera, picker } = fileInputs(dialog)
    expect(camera).toHaveAttribute('capture', 'environment')
    expect(camera).toHaveAttribute('accept', 'image/*')
    expect(picker).toHaveAttribute('accept', 'image/*')
  })

  it('closes without a request when cancelled', async () => {
    renderSection()
    await openDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(importRecipePhoto).not.toHaveBeenCalled()
  })

  it.each(['camera', 'picker'] as const)(
    'imports a photo from the %s and closes the dialog',
    async (source) => {
      let finish: (value: RecipeImportResult) => void = () => {}
      importRecipePhoto.mockReturnValue(
        new Promise((resolve) => {
          finish = resolve
        }),
      )
      const { cache, onImported } = renderSection()
      const dialog = await openDialog()
      await userEvent.upload(fileInputs(dialog)[source], photo)

      expect(await screen.findByRole('status')).toHaveTextContent(
        'Rezept wird erkannt …',
      )
      const used = source === 'camera' ? 'Foto aufnehmen' : 'Foto auswählen'
      const other = source === 'camera' ? 'Foto auswählen' : 'Foto aufnehmen'
      expect(screen.getByRole('button', { name: used })).toHaveAttribute(
        'data-loading',
      )
      expect(screen.getByRole('button', { name: used })).toBeDisabled()
      expect(screen.getByRole('button', { name: other })).not.toHaveAttribute(
        'data-loading',
      )
      expect(screen.getByRole('button', { name: other })).toBeDisabled()
      finish(result)

      await waitFor(() => expect(onImported).toHaveBeenCalled())
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      expect(downscalePhoto).toHaveBeenCalledWith(photo)
      expect(importRecipePhoto).toHaveBeenCalledWith(
        scaled,
        expect.any(AbortSignal),
      )
      expect(cache.current?.draft.name).toBe('Apfelkuchen')
    },
  )

  it.each([
    'invalid-image',
    'no-recipe',
    'recognition-unavailable',
    'rate-limited',
    'unexpected',
  ] as const)('keeps the dialog open with the %s message', async (code) => {
    importRecipePhoto.mockRejectedValueOnce(new RecipeImportError(code))
    const { onImported } = renderSection()
    const dialog = await openDialog()
    await userEvent.upload(fileInputs(dialog).picker, photo)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Rezepterkennung fehlgeschlagen')
    expect(alert).toHaveTextContent(recipeImportErrorMessages[code])
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(onImported).not.toHaveBeenCalled()

    importRecipePhoto.mockResolvedValueOnce(result)
    await userEvent.upload(fileInputs(dialog).picker, photo)
    await waitFor(() => expect(onImported).toHaveBeenCalled())
  })

  it.each([
    [
      'the cancel button',
      () => userEvent.click(screen.getByRole('button', { name: 'Abbrechen' })),
    ],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('cancels a running photo import with %s', async (_kind, close) => {
    let finish: (value: RecipeImportResult) => void = () => {}
    importRecipePhoto.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { cache, onImported } = renderSection()
    const dialog = await openDialog()
    await userEvent.upload(fileInputs(dialog).picker, photo)
    await screen.findByRole('status')
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeEnabled()
    const signal = importRecipePhoto.mock.calls[0][1]

    await close()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(signal?.aborted).toBe(true)
    finish(result)
    await new Promise((done) => setTimeout(done, 0))
    expect(cache.current).toBeNull()
    expect(onImported).not.toHaveBeenCalled()

    const reopened = await openDialog()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto auswählen' })).toBeEnabled()
    importRecipePhoto.mockResolvedValueOnce(result)
    await userEvent.upload(fileInputs(reopened).picker, photo)
    await waitFor(() => expect(onImported).toHaveBeenCalled())
  })

  it('cancels a running photo import when the page is left', async () => {
    let finish: (value: RecipeImportResult) => void = () => {}
    importRecipePhoto.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { cache, onImported, unmount } = renderSection()
    const dialog = await openDialog()
    await userEvent.upload(fileInputs(dialog).picker, photo)
    await screen.findByRole('status')
    const signal = importRecipePhoto.mock.calls[0][1]

    unmount()
    expect(signal?.aborted).toBe(true)
    finish(result)
    await new Promise((done) => setTimeout(done, 0))
    expect(cache.current).toBeNull()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('blocks photo imports during a synchronization failure', async () => {
    syncStatus = { failed: true, synced: false }
    renderSection()
    await openDialog()
    expect(screen.getByText(syncBlockedMessage)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Foto aufnehmen' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Foto auswählen' }),
    ).toBeDisabled()
  })
})
