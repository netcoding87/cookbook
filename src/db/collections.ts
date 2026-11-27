import { electricCollectionOptions } from '@tanstack/electric-db-collection'
import { createCollection } from '@tanstack/react-db'
import { recipeSchema } from '@/lib/recipe'

export function createRecipeScope(sessionId: string) {
  let syncError: string | null = null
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

  function setSyncError(value: string | null) {
    if (disposed || syncError === value) return
    syncError = value
    listeners.forEach((listener) => listener())
  }

  async function mutate(method: 'POST' | 'DELETE', body: unknown) {
    const response = await fetch('/api/recipes', {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Cookbook-Session': sessionId,
      },
      body: JSON.stringify(body),
      signal: abortController.signal,
      cache: 'no-store',
    })
    if (!response.ok) {
      throw new Error(
        `Rezept konnte nicht gespeichert werden (${response.status}).`,
      )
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
      startSync: false,
      shapeOptions: {
        url: url.toString(),
        headers: { 'X-Cookbook-Session': sessionId },
        fetchClient: async (input, init) => {
          const response = await fetch(input, { ...init, cache: 'no-store' })
          if (response.ok && response.headers.has('electric-up-to-date')) {
            setSyncError(null)
          }
          return response
        },
        onError: (error) => {
          if (disposed) return
          console.error('Rezept-Synchronisierung fehlgeschlagen:', error)
          setSyncError(
            'Rezepte konnten nicht synchronisiert werden. Bitte die Seite neu laden.',
          )
          return {}
        },
      },
      onInsert: ({ transaction }) =>
        mutate('POST', transaction.mutations[0].modified),
      onDelete: ({ transaction }) =>
        mutate('DELETE', { id: transaction.mutations[0].original.id }),
    }),
  )

  return {
    collection,
    getSyncError: () => syncError,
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
