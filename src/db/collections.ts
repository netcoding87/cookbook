import { electricCollectionOptions } from '@tanstack/electric-db-collection'
import { createCollection } from '@tanstack/react-db'
import { recipeSchema } from '@/lib/recipe'

let syncError: string | null = null
const syncListeners = new Set<() => void>()

export function subscribeToRecipeSync(listener: () => void) {
  syncListeners.add(listener)
  return () => syncListeners.delete(listener)
}

export function getRecipeSyncError() {
  return syncError
}

async function mutate(method: 'POST' | 'DELETE', body: unknown) {
  const response = await fetch('/api/recipes', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(
      `Rezept konnte nicht gespeichert werden (${response.status}).`,
    )
  }
  const payload: unknown = await response.json()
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

export const recipesCollection = createCollection(
  electricCollectionOptions({
    schema: recipeSchema,
    getKey: (recipe) => recipe.id,
    startSync: false,
    shapeOptions: {
      url: new URL(
        '/api/electric/recipes',
        typeof window === 'undefined'
          ? 'http://localhost:5371'
          : window.location.origin,
      ).toString(),
      onError: (error) => {
        console.error('Rezept-Synchronisierung fehlgeschlagen:', error)
        syncError =
          'Rezepte konnten nicht synchronisiert werden. Bitte die Seite neu laden.'
        syncListeners.forEach((listener) => listener())
      },
    },
    onInsert: ({ transaction }) =>
      mutate('POST', transaction.mutations[0].modified),
    onDelete: ({ transaction }) =>
      mutate('DELETE', { id: transaction.mutations[0].original.id }),
  }),
)
