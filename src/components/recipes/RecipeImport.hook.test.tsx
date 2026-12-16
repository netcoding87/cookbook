// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRecipeImport } from './RecipeImport'
import { RecipeDraftContext } from './RecipeDraftContext'
import { RecipeFeedbackContext } from './RecipeFeedbackContext'
import type { ReactNode } from 'react'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeScope } from '@/db/collections'
import type { RecipeImportResult } from '@/lib/recipe-import/model'
import { syncBlockedMessage } from '@/db/collections'
import { downscalePhoto } from '@/lib/recipe-import/photo-downscale'
import {
  RecipeImportError,
  recipeImportErrorMessages,
} from '@/lib/recipe-import/model'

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
const importRecipePhoto =
  vi.fn<(photo: Blob, signal?: AbortSignal) => Promise<RecipeImportResult>>()
const scope = {
  importRecipe: vi.fn(),
  importRecipePhoto,
  getSyncStatus: () => syncStatus,
  subscribeToSync: () => () => {},
} as unknown as RecipeScope

const photo = new Blob(['original'], { type: 'image/heic' })
const scaled = new Blob(['scaled'], { type: 'image/jpeg' })

function renderImport(cache = { current: null as RecipeDraft | null }) {
  const onImported = vi.fn()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RecipeDraftContext.Provider value={cache}>
      <RecipeFeedbackContext.Provider
        value={{ message: '', setMessage: vi.fn() }}
      >
        {children}
      </RecipeFeedbackContext.Provider>
    </RecipeDraftContext.Provider>
  )
  const hook = renderHook(() => useRecipeImport(scope, onImported), {
    wrapper,
  })
  return { cache, hook, onImported }
}

beforeEach(() => {
  syncStatus = { failed: false, synced: true }
  vi.mocked(downscalePhoto).mockResolvedValue(scaled)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('useRecipeImport with photos', () => {
  it('imports the downscaled photo into the draft', async () => {
    importRecipePhoto.mockResolvedValue(result)
    const { cache, hook, onImported } = renderImport()
    let outcome = ''
    await act(async () => {
      outcome = await hook.result.current.runPhoto(photo)
    })
    expect(outcome).toBe('imported')
    expect(downscalePhoto).toHaveBeenCalledWith(photo)
    expect(importRecipePhoto).toHaveBeenCalledWith(
      scaled,
      expect.any(AbortSignal),
    )
    expect(cache.current?.draft.name).toBe('Apfelkuchen')
    expect(cache.current?.image).toEqual({ action: 'keep' })
    expect(onImported).toHaveBeenCalled()
  })

  it.each(['no-recipe', 'recognition-unavailable', 'rate-limited'] as const)(
    'shows the %s failure',
    async (code) => {
      importRecipePhoto.mockRejectedValue(new RecipeImportError(code))
      const { cache, hook } = renderImport()
      await act(async () => {
        await hook.result.current.runPhoto(photo)
      })
      expect(hook.result.current.error).toBe(recipeImportErrorMessages[code])
      expect(cache.current).toBeNull()
    },
  )

  it('reports an undecodable photo without a request', async () => {
    vi.mocked(downscalePhoto).mockRejectedValue(
      new RecipeImportError('invalid-image'),
    )
    const { hook } = renderImport()
    await act(async () => {
      await hook.result.current.runPhoto(photo)
    })
    expect(hook.result.current.error).toBe(
      recipeImportErrorMessages['invalid-image'],
    )
    expect(importRecipePhoto).not.toHaveBeenCalled()
  })

  it('blocks photo imports during a synchronization failure', async () => {
    syncStatus = { failed: true, synced: false }
    const { hook } = renderImport()
    await act(async () => {
      await hook.result.current.runPhoto(photo)
    })
    expect(hook.result.current.error).toBe(syncBlockedMessage)
    expect(downscalePhoto).not.toHaveBeenCalled()
    expect(importRecipePhoto).not.toHaveBeenCalled()
  })

  it('does not start a second import while one is running', async () => {
    let finish: (value: RecipeImportResult) => void = () => {}
    importRecipePhoto.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { hook } = renderImport()
    let first: Promise<string> = Promise.resolve('')
    let second = ''
    await act(async () => {
      first = hook.result.current.runPhoto(photo)
      second = await hook.result.current.runPhoto(photo)
    })
    expect(second).toBe('failed')
    expect(hook.result.current.pending).toBe(true)
    await act(async () => {
      finish(result)
      await first
    })
    expect(importRecipePhoto).toHaveBeenCalledTimes(1)
    expect(hook.result.current.pending).toBe(false)
  })
})

describe('cancelling an import', () => {
  function deferred() {
    let resolve: (value: RecipeImportResult) => void = () => {}
    let reject: (cause: unknown) => void = () => {}
    const promise = new Promise<RecipeImportResult>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, reject, resolve }
  }

  it('aborts the request and resolves as cancelled', async () => {
    const response = deferred()
    importRecipePhoto.mockImplementation((_photo, signal) => {
      signal?.addEventListener('abort', () =>
        response.reject(new DOMException('Aborted', 'AbortError')),
      )
      return response.promise
    })
    const { cache, hook, onImported } = renderImport()
    let running: Promise<string> = Promise.resolve('')
    await act(() => {
      running = hook.result.current.runPhoto(photo)
    })
    expect(hook.result.current.pending).toBe(true)
    const signal = importRecipePhoto.mock.calls[0][1]

    await act(() => {
      hook.result.current.cancel()
    })
    expect(await running).toBe('cancelled')
    expect(signal?.aborted).toBe(true)
    expect(hook.result.current.pending).toBe(false)
    expect(hook.result.current.error).toBe('')
    expect(cache.current).toBeNull()
    expect(onImported).not.toHaveBeenCalled()
  })

  it.each([
    [
      'success',
      (response: ReturnType<typeof deferred>) => response.resolve(result),
    ],
    [
      'failure',
      (response: ReturnType<typeof deferred>) =>
        response.reject(new RecipeImportError('no-recipe')),
    ],
  ])('ignores a late %s', async (_kind, settle) => {
    const response = deferred()
    importRecipePhoto.mockReturnValue(response.promise)
    const { cache, hook, onImported } = renderImport()
    let running: Promise<string> = Promise.resolve('')
    await act(() => {
      running = hook.result.current.runPhoto(photo)
    })
    await act(async () => {
      hook.result.current.cancel()
      settle(response)
      expect(await running).toBe('cancelled')
    })
    expect(hook.result.current.error).toBe('')
    expect(cache.current).toBeNull()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('starts a new import after cancelling and keeps it running', async () => {
    const first = deferred()
    const second = deferred()
    importRecipePhoto
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { cache, hook } = renderImport()
    let firstRun: Promise<string> = Promise.resolve('')
    let secondRun: Promise<string> = Promise.resolve('')
    await act(() => {
      firstRun = hook.result.current.runPhoto(photo)
    })
    await act(() => {
      hook.result.current.cancel()
    })
    await act(() => {
      secondRun = hook.result.current.runPhoto(photo)
    })
    await act(async () => {
      first.resolve(result)
      expect(await firstRun).toBe('cancelled')
    })
    // The settled first import must not release the second one.
    expect(hook.result.current.pending).toBe(true)
    await act(async () => {
      second.resolve(result)
      expect(await secondRun).toBe('imported')
    })
    expect(hook.result.current.pending).toBe(false)
    expect(cache.current?.draft.name).toBe('Apfelkuchen')
  })

  it('sends nothing when cancelled while the photo is downscaled', async () => {
    let finishDownscale: (value: Blob) => void = () => {}
    vi.mocked(downscalePhoto).mockReturnValue(
      new Promise((resolve) => {
        finishDownscale = resolve
      }),
    )
    const { hook } = renderImport()
    let running: Promise<string> = Promise.resolve('')
    await act(() => {
      running = hook.result.current.runPhoto(photo)
    })
    await act(async () => {
      hook.result.current.cancel()
      finishDownscale(scaled)
      expect(await running).toBe('cancelled')
    })
    expect(importRecipePhoto).not.toHaveBeenCalled()
    expect(hook.result.current.error).toBe('')
  })
})
