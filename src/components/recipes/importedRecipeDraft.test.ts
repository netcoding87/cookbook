import { describe, expect, it, vi } from 'vitest'
import { discardChangesMessage } from '@/components/auth/UnsavedChangesContext'
import {
  createImportedRecipeDraft,
  importedImageFile,
  storeImportedRecipeDraft,
} from './importedRecipeDraft'
import type { RecipeDraft } from './RecipeDraftContext'
import type { RecipeImportResult } from '@/lib/recipe-import/model'

const result: RecipeImportResult = {
  recipe: {
    name: 'Suppe',
    subtitle: null,
    tags: [],
    category: null,
    rating: null,
    difficulty: null,
    servings: '4',
    preparationTime: null,
    cookingTime: null,
    restTime: null,
    ingredients: [{ name: 'Wasser', amount: '1', unit: '9' }],
    preparations: '<p>Kochen</p>',
    source: 'https://example.com/suppe',
  },
  image: { contentType: 'image/png', data: btoa('PNGDATA') },
}

describe('importedImageFile', () => {
  it('converts base64 data into a typed file', async () => {
    const file = importedImageFile({
      contentType: 'image/webp',
      data: btoa('abc'),
    })
    expect(file.type).toBe('image/webp')
    expect(file.name).toBe('rezeptbild.webp')
    expect(await file.text()).toBe('abc')
  })
})

describe('createImportedRecipeDraft', () => {
  it('creates a dirty new-recipe draft with a fresh ID and the image', () => {
    const first = createImportedRecipeDraft(result)
    const second = createImportedRecipeDraft(result)
    expect(first.recipe).toBeUndefined()
    expect(first.initial.name).toBe('')
    expect(first.draft).toMatchObject({
      ...result.recipe,
      id: first.initial.id,
    })
    expect(first.draft.id).not.toBe(second.draft.id)
    expect(first.image.action).toBe('replace')
    expect(first.error).toBe('')
  })

  it('notes a failed image import', () => {
    const draft = createImportedRecipeDraft({
      recipe: result.recipe,
      imageFailed: true,
    })
    expect(draft.image).toEqual({ action: 'keep' })
    expect(draft.error).toBe('Das Rezeptbild konnte nicht übernommen werden.')
  })
})

describe('storeImportedRecipeDraft', () => {
  function dirtyDraft(): RecipeDraft {
    const draft = createImportedRecipeDraft({ recipe: result.recipe })
    return { ...draft, draft: { ...draft.draft, name: 'Angefangen' } }
  }

  it('stores the draft without asking when nothing is unsaved', () => {
    const cache = { current: null as RecipeDraft | null }
    const confirm = vi.fn(() => true)
    expect(storeImportedRecipeDraft(cache, result, confirm)).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(cache.current?.draft.name).toBe('Suppe')
  })

  it('replaces an empty form without asking', () => {
    const initial = createImportedRecipeDraft({ recipe: result.recipe }).initial
    const cache = {
      current: {
        initial,
        draft: initial,
        image: { action: 'keep' },
        tag: '',
        error: '',
        conflict: false,
        pending: false,
      } as RecipeDraft | null,
    }
    const confirm = vi.fn(() => true)
    expect(storeImportedRecipeDraft(cache, result, confirm)).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(cache.current?.draft.name).toBe('Suppe')
  })

  it('replaces a draft unchanged since the last import without asking', () => {
    const previous = createImportedRecipeDraft(result)
    const cache = { current: previous as RecipeDraft | null }
    const confirm = vi.fn(() => true)
    expect(storeImportedRecipeDraft(cache, result, confirm)).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(cache.current).not.toBe(previous)
    expect(cache.current?.draft.id).not.toBe(previous.draft.id)
  })

  it('asks before replacing an imported draft with a changed image or tag', () => {
    const previous = createImportedRecipeDraft(result)
    const confirm = vi.fn(() => false)
    const removedImage = {
      current: { ...previous, image: { action: 'remove' } } as RecipeDraft,
    }
    expect(storeImportedRecipeDraft(removedImage, result, confirm)).toBe(false)
    const typedTag = { current: { ...previous, tag: 'Suppe' } }
    expect(storeImportedRecipeDraft(typedTag, result, confirm)).toBe(false)
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('replaces an unsaved draft after confirmation', () => {
    const cache = { current: dirtyDraft() as RecipeDraft | null }
    const confirm = vi.fn(() => true)
    expect(storeImportedRecipeDraft(cache, result, confirm)).toBe(true)
    expect(confirm).toHaveBeenCalledWith(discardChangesMessage)
    expect(cache.current?.draft.name).toBe('Suppe')
  })

  it('keeps an unsaved draft when declined', () => {
    const existing = dirtyDraft()
    const cache = { current: existing as RecipeDraft | null }
    expect(storeImportedRecipeDraft(cache, result, () => false)).toBe(false)
    expect(cache.current).toBe(existing)
  })

  it('removes a form image when a photo import without image replaces it', () => {
    const previous = createImportedRecipeDraft(result)
    expect(previous.image.action).toBe('replace')
    const cache = { current: previous as RecipeDraft | null }
    const photoResult: RecipeImportResult = {
      recipe: { ...result.recipe, name: 'Apfelkuchen', source: null },
    }
    expect(storeImportedRecipeDraft(cache, photoResult, () => true)).toBe(true)
    expect(cache.current?.draft.name).toBe('Apfelkuchen')
    expect(cache.current?.draft.hasImage).toBe(false)
    expect(cache.current?.image).toEqual({ action: 'keep' })
  })
})
