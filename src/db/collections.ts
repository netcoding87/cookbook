import { snakeCamelMapper } from '@electric-sql/client'
import {
  TimeoutWaitingForTxIdError,
  electricCollectionOptions,
} from '@tanstack/electric-db-collection'
import { createCollection } from '@tanstack/react-db'
import { z } from 'zod'
import { recipeSchema } from '@/lib/recipe'
import {
  RecipeImportError,
  recipeImportErrorCodes,
} from '@/lib/recipe-import/model'
import type { Recipe } from '@/lib/recipe'
import type { RecipeImportResult } from '@/lib/recipe-import/model'

export type RecipeImageChange =
  { action: 'keep' } | { action: 'remove' } | { action: 'replace'; file: File }

export class RecipeConflictError extends Error {}

/**
 * The server stored a change, but synchronization did not deliver it in
 * time. The change becomes visible once synchronization works again.
 */
export class RecipeSyncPendingError extends Error {
  constructor() {
    super(
      'Die Änderung wurde gespeichert und erscheint, sobald die Synchronisierung wieder läuft.',
    )
  }
}

/** How long a stored change waits for the stream before it counts as pending. */
const syncConfirmationTimeout = 5_000

/** Reports a stored change whose stream confirmation timed out as pending. */
async function confirmed(persisted: Promise<unknown>) {
  try {
    await persisted
  } catch (error) {
    if (error instanceof TimeoutWaitingForTxIdError)
      throw new RecipeSyncPendingError()
    throw error
  }
}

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

export const syncPendingSavedMessage =
  'Rezept gespeichert. Es erscheint, sobald die Synchronisierung wieder läuft.'

export const syncPendingDeletedMessage =
  'Rezept gelöscht. Es verschwindet aus der Übersicht, sobald die Synchronisierung wieder läuft.'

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

/** What a recipe collection needs from the scope that owns it. */
export type RecipeCollectionContext = {
  sessionId: string
  /** Session-scoped, uncached shape URL of the recipe proxy. */
  shapeUrl: string
  /** Reports that the stream delivered a fully synchronized state. */
  reportSynced: () => void
  /**
   * Reports a stream failure. Returns false after the scope was disposed,
   * when the stream must not retry.
   */
  reportFailure: (error: unknown) => boolean
  /**
   * Reports that the synchronization service is unreachable or answered with
   * a server error. The stream keeps retrying; the next fully synchronized
   * response clears the failure.
   */
  reportUnavailable: (cause: unknown) => void
  /** Persists one confirmed mutation through the recipe API. */
  persist: {
    insert: (recipe: Recipe, metadata: unknown) => Promise<{ txid: number }>
    update: (recipe: Recipe, metadata: unknown) => Promise<{ txid: number }>
    delete: (id: string) => Promise<{ txid: number }>
  }
}

/** Synchronizes the session's recipes through the ElectricSQL proxy. */
export function createElectricRecipeCollection(
  context: RecipeCollectionContext,
) {
  return createCollection(
    electricCollectionOptions({
      schema: recipeSchema,
      getKey: (recipe) => recipe.id,
      // The scope lives for the whole verified session and is shared by all
      // signed-in routes; only dispose() may clean it up, not idle GC.
      gcTime: 0,
      startSync: false,
      shapeOptions: {
        url: context.shapeUrl,
        columnMapper: snakeCamelMapper(),
        headers: { 'X-Cookbook-Session': context.sessionId },
        // ElectricSQL retries network errors and 5xx responses without calling
        // onError, so an outage is only visible here.
        fetchClient: async (input, init) => {
          let response: Response
          try {
            response = await fetch(input, { ...init, cache: 'no-store' })
          } catch (error) {
            if (!init?.signal?.aborted) context.reportUnavailable(error)
            throw error
          }
          if (response.status >= 500) {
            context.reportUnavailable(
              new Error(
                `Synchronisierungsdienst antwortet mit ${response.status}`,
              ),
            )
          } else if (
            response.ok &&
            response.headers.has('electric-up-to-date')
          ) {
            context.reportSynced()
          }
          return response
        },
        // Retry at least every 10 s so a recovery is noticed soon.
        backoffOptions: {
          initialDelay: 1_000,
          maxDelay: 10_000,
          multiplier: 2,
        },
        onError: (error) => (context.reportFailure(error) ? {} : undefined),
      },
      // Wait for the stream to deliver the stored change; after this timeout
      // confirmed() reports it as pending instead of failed.
      onInsert: async ({ collection, transaction }) => {
        const mutation = transaction.mutations[0]
        const { txid } = await context.persist.insert(
          mutation.modified,
          mutation.metadata,
        )
        await collection.utils.awaitTxId(txid, syncConfirmationTimeout)
      },
      onUpdate: async ({ collection, transaction }) => {
        const mutation = transaction.mutations[0]
        const { txid } = await context.persist.update(
          mutation.modified,
          mutation.metadata,
        )
        await collection.utils.awaitTxId(txid, syncConfirmationTimeout)
      },
      onDelete: async ({ collection, transaction }) => {
        const { txid } = await context.persist.delete(
          transaction.mutations[0].original.id,
        )
        await collection.utils.awaitTxId(txid, syncConfirmationTimeout)
      },
    }),
  )
}

export type RecipeCollection = ReturnType<typeof createElectricRecipeCollection>

/**
 * Creates the recipe scope of one verified session. `createRecipeCollection`
 * replaces the synchronized collection; tests pass an in-memory one.
 */
export function createRecipeScope(
  sessionId: string,
  createRecipeCollection: (
    context: RecipeCollectionContext,
  ) => RecipeCollection = createElectricRecipeCollection,
) {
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

  const collection = createRecipeCollection({
    sessionId,
    shapeUrl: url.toString(),
    reportSynced: () => updateSyncStatus({ failed: false, synced: true }),
    reportFailure: (error) => {
      if (disposed) return false
      console.error('Rezept-Synchronisierung fehlgeschlagen:', error)
      updateSyncStatus({ failed: true })
      return true
    },
    reportUnavailable: (cause) => {
      // Log once per outage, not on every retry.
      if (disposed || syncStatus.failed) return
      console.error('Rezept-Synchronisierung nicht erreichbar:', cause)
      updateSyncStatus({ failed: true })
    },
    persist: {
      insert: (recipe, metadata) => mutate('POST', recipe, metadata),
      update: (recipe, metadata) => mutate('PUT', recipe, metadata),
      delete: (id) => mutate('DELETE', { id }),
    },
  })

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
      confirmed(
        collection.insert(
          { ...recipe, revision: 1, hasImage: image.action === 'replace' },
          { metadata: { image } },
        ).isPersisted.promise,
      ),
    updateRecipe: (
      recipe: Recipe,
      expectedRevision: number,
      image: RecipeImageChange,
    ) =>
      confirmed(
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
      ),
    deleteRecipe: (id: string) =>
      confirmed(collection.delete(id).isPersisted.promise),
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
