import { snakeCamelMapper } from '@electric-sql/client'
import { electricCollectionOptions } from '@tanstack/electric-db-collection'
import { createCollection } from '@tanstack/react-db'
import { z } from 'zod'
import type { Recipe } from '@/lib/recipe'
import type { RecipeImportResult } from '@/lib/recipe-import/model'
import { recipeSchema } from '@/lib/recipe'
import {
  RecipeImportError,
  recipeImportErrorCodes,
} from '@/lib/recipe-import/model'

export type RecipeImageChange =
  { action: 'keep' } | { action: 'remove' } | { action: 'replace'; file: File }

export class RecipeConflictError extends Error {}

export type RecipeSyncStatus = {
  /** The synchronization stream is currently failing. */
  failed: boolean
  /** The scope has confirmed a fully synchronized state at least once. */
  synced: boolean
}

export const initialRecipeSyncStatus: RecipeSyncStatus = {
  failed: false,
  synced: false,
}

export const syncBlockedMessage =
  'Rezepte werden gerade nicht synchronisiert. Änderungen sind vorübergehend nicht möglich.'

const recipeImportResultSchema = z.object({
  recipe: recipeSchema.omit({ id: true, revision: true, hasImage: true }),
  image: z
    .object({ contentType: z.string().min(1), data: z.string().min(1) })
    .optional(),
  imageFailed: z.boolean().optional(),
})

const recipeImportFailureSchema = z.object({
  code: z.enum(recipeImportErrorCodes),
})

const shareStateSchema = z.discriminatedUnion('enabled', [
  z.object({ enabled: z.literal(false), token: z.null() }),
  z.object({ enabled: z.literal(true), token: z.string().min(1) }),
])

function saveMetadata(value: unknown): {
  image: RecipeImageChange
  expectedRevision?: number
} {
  if (value == null) return { image: { action: 'keep' } }
  if (typeof value !== 'object' || !('image' in value))
    throw new Error('Ungültige Rezeptänderung.')
  const image = value.image
  if (typeof image !== 'object' || image === null || !('action' in image))
    throw new Error('Ungültige Bildänderung.')
  let parsedImage: RecipeImageChange
  if (image.action === 'keep' || image.action === 'remove') {
    parsedImage = { action: image.action }
  } else if (
    image.action === 'replace' &&
    'file' in image &&
    image.file instanceof File
  ) {
    parsedImage = { action: 'replace', file: image.file }
  } else {
    throw new Error('Ungültige Bildänderung.')
  }
  const expectedRevision =
    'expectedRevision' in value && typeof value.expectedRevision === 'number'
      ? value.expectedRevision
      : undefined
  return { image: parsedImage, expectedRevision }
}

export function createRecipeScope(sessionId: string) {
  let syncStatus = initialRecipeSyncStatus
  let disposed = false
  const listeners = new Set<() => void>()
  const abortController = new AbortController()
  const url = new URL(
    '/api/electric/recipes',
    typeof window === 'undefined'
      ? 'http://localhost:5371'
      : window.location.origin,
  )
  url.searchParams.set('scope', crypto.randomUUID())

  function updateSyncStatus(partial: Partial<RecipeSyncStatus>) {
    const next = { ...syncStatus, ...partial }
    if (
      disposed ||
      (next.failed === syncStatus.failed && next.synced === syncStatus.synced)
    )
      return
    syncStatus = next
    listeners.forEach((listener) => listener())
  }

  async function mutate(
    method: 'POST' | 'PUT' | 'DELETE',
    recipe: Recipe | { id: string },
    metadata?: unknown,
  ) {
    if (syncStatus.failed) throw new Error(syncBlockedMessage)
    let body: BodyInit
    const headers: Record<string, string> = { 'X-Cookbook-Session': sessionId }
    if (method === 'DELETE') {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(recipe)
    } else {
      const { image, expectedRevision } = saveMetadata(metadata)
      const form = new FormData()
      form.set('recipe', JSON.stringify(recipe))
      form.set('imageAction', image.action)
      if (expectedRevision !== undefined)
        form.set('expectedRevision', String(expectedRevision))
      if (image.action === 'replace') form.set('image', image.file)
      body = form
    }
    const response = await fetch('/api/recipes', {
      method,
      headers,
      body,
      signal: abortController.signal,
      cache: 'no-store',
    })
    if (!response.ok) {
      if (response.status === 409)
        throw new RecipeConflictError(
          'Das Rezept wurde zwischenzeitlich geändert.',
        )
      const payload: unknown = await response.json().catch(() => null)
      const message =
        typeof payload === 'object' &&
        payload !== null &&
        'error' in payload &&
        typeof payload.error === 'string'
          ? payload.error
          : `Rezept konnte nicht gespeichert werden (${response.status}).`
      throw new Error(message)
    }
    const payload: unknown = await response.json()
    if (disposed) throw new Error('Die Sitzung wurde beendet.')
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('txid' in payload) ||
      typeof payload.txid !== 'number'
    ) {
      throw new Error('Ungültige Antwort vom Server.')
    }
    return { txid: payload.txid }
  }

  const collection = createCollection(
    electricCollectionOptions({
      schema: recipeSchema,
      getKey: (recipe) => recipe.id,
      // The scope lives for the whole verified session and is shared by all
      // signed-in routes; only dispose() may clean it up, not idle GC.
      gcTime: 0,
      startSync: false,
      shapeOptions: {
        url: url.toString(),
        columnMapper: snakeCamelMapper(),
        headers: { 'X-Cookbook-Session': sessionId },
        fetchClient: async (input, init) => {
          const response = await fetch(input, { ...init, cache: 'no-store' })
          if (response.ok && response.headers.has('electric-up-to-date')) {
            updateSyncStatus({ failed: false, synced: true })
          }
          return response
        },
        onError: (error) => {
          if (disposed) return
          console.error('Rezept-Synchronisierung fehlgeschlagen:', error)
          updateSyncStatus({ failed: true })
          return {}
        },
      },
      onInsert: ({ transaction }) => {
        const mutation = transaction.mutations[0]
        return mutate('POST', mutation.modified, mutation.metadata)
      },
      onUpdate: ({ transaction }) => {
        const mutation = transaction.mutations[0]
        return mutate('PUT', mutation.modified, mutation.metadata)
      },
      onDelete: ({ transaction }) =>
        mutate('DELETE', { id: transaction.mutations[0].original.id }),
    }),
  )

  /**
   * Posts an import request. The optional signal cancels this import only;
   * a cancelled import rejects with the signal's reason and never resolves
   * with a result, even when the response already arrived.
   */
  async function postRecipeImport(
    endpoint: string,
    init: { headers?: Record<string, string>; body: BodyInit },
    signal?: AbortSignal,
  ): Promise<RecipeImportResult> {
    signal?.throwIfAborted()
    if (syncStatus.failed) throw new Error(syncBlockedMessage)
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { ...init.headers, 'X-Cookbook-Session': sessionId },
        body: init.body,
        signal: signal
          ? AbortSignal.any([abortController.signal, signal])
          : abortController.signal,
        cache: 'no-store',
      })
    } catch {
      signal?.throwIfAborted()
      throw new RecipeImportError('unexpected')
    }
    const data: unknown = await response.json().catch(() => null)
    signal?.throwIfAborted()
    if (abortController.signal.aborted)
      throw new Error('Die Sitzung wurde beendet.')
    if (!response.ok) {
      const failure = recipeImportFailureSchema.safeParse(data)
      throw new RecipeImportError(
        failure.success ? failure.data.code : 'unexpected',
      )
    }
    const result = recipeImportResultSchema.safeParse(data)
    if (!result.success) throw new RecipeImportError('unexpected')
    return result.data
  }

  return {
    collection,
    getRecipeShare: async (id: string) => {
      const shareUrl = new URL('/api/recipe-share', window.location.origin)
      shareUrl.searchParams.set('id', id)
      const response = await fetch(shareUrl, {
        headers: { 'X-Cookbook-Session': sessionId },
        signal: abortController.signal,
        cache: 'no-store',
      })
      if (!response.ok)
        throw new Error('Rezeptfreigabe konnte nicht geladen werden.')
      const data: unknown = await response.json()
      if (abortController.signal.aborted)
        throw new Error('Die Sitzung wurde beendet.')
      return shareStateSchema.parse(data)
    },
    setRecipeShare: async (id: string, enabled: boolean) => {
      if (syncStatus.failed) throw new Error(syncBlockedMessage)
      const response = await fetch('/api/recipe-share', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Cookbook-Session': sessionId,
        },
        body: JSON.stringify({ id, enabled }),
        signal: abortController.signal,
        cache: 'no-store',
      })
      if (!response.ok)
        throw new Error('Rezeptfreigabe konnte nicht gespeichert werden.')
      const data: unknown = await response.json()
      if (abortController.signal.aborted)
        throw new Error('Die Sitzung wurde beendet.')
      return shareStateSchema.parse(data)
    },
    importRecipe: (link: string, signal?: AbortSignal) =>
      postRecipeImport(
        '/api/recipe-import',
        {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: link }),
        },
        signal,
      ),
    importRecipePhoto: (photo: Blob, signal?: AbortSignal) => {
      const body = new FormData()
      body.set('photo', photo, 'photo.jpg')
      return postRecipeImport('/api/recipe-photo-import', { body }, signal)
    },
    loadRecipe: async (id: string) => {
      const recipeUrl = new URL('/api/recipes', window.location.origin)
      recipeUrl.searchParams.set('id', id)
      const response = await fetch(recipeUrl, {
        headers: { 'X-Cookbook-Session': sessionId },
        signal: abortController.signal,
        cache: 'no-store',
      })
      if (!response.ok || disposed)
        throw new Error('Das Rezept konnte nicht erneut geladen werden.')
      const data: unknown = await response.json()
      if (abortController.signal.aborted)
        throw new Error('Die Sitzung wurde beendet.')
      return recipeSchema.parse(data)
    },
    createRecipe: (recipe: Recipe, image: RecipeImageChange) =>
      collection.insert(
        { ...recipe, revision: 1, hasImage: image.action === 'replace' },
        { metadata: { image } },
      ).isPersisted.promise,
    updateRecipe: (
      recipe: Recipe,
      expectedRevision: number,
      image: RecipeImageChange,
    ) =>
      collection.update(
        recipe.id,
        { metadata: { image, expectedRevision } },
        (draft) => {
          Object.assign(draft, recipe, {
            revision: expectedRevision + 1,
            ...(image.action === 'replace'
              ? { hasImage: true }
              : image.action === 'remove'
                ? { hasImage: false }
                : {}),
          })
        },
      ).isPersisted.promise,
    getSyncStatus: () => syncStatus,
    subscribeToSync: (listener: () => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispose: () => {
      disposed = true
      abortController.abort()
      listeners.clear()
      return collection.cleanup()
    },
  }
}

export type RecipeScope = ReturnType<typeof createRecipeScope>
