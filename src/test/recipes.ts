import { TimeoutWaitingForTxIdError } from '@tanstack/electric-db-collection'
import { createCollection } from '@tanstack/react-db'
import { HttpResponse, http } from 'msw'
import { createRecipeScope } from '@/db/collections'
import { recipeSchema } from '@/lib/recipe'
import { server } from './msw/server'
import type { ChangeMessageOrDeleteKeyMessage } from '@tanstack/db'
import type {
  RecipeCollection,
  RecipeCollectionContext,
} from '@/db/collections'
import type { Recipe } from '@/lib/recipe'

type SyncParams = {
  begin: () => void
  write: (message: ChangeMessageOrDeleteKeyMessage<Recipe, string>) => void
  commit: () => void
  markReady: () => void
}

export type TestRecipeScopeOptions = {
  /** Recipes the server holds and the stream delivers. */
  recipes?: Array<Recipe>
  /**
   * `ready` (default) delivers the recipes immediately; `loading` waits for
   * `stream.deliver()`. A failing stream is simulated with `stream.fail()`.
   */
  collection?: 'ready' | 'loading'
  /** Whether the stream reports a synchronized state once ready. */
  synced?: boolean
}

/**
 * A recipe scope for component tests. The scope is the real one: every
 * request (save, load, delete, sharing, import) goes through `fetch` and is
 * answered by MSW handlers that act on `server.recipes`. Only the
 * ElectricSQL stream is replaced by an in-memory collection: changes the
 * server confirmed are delivered like the stream would, and `stream`
 * simulates changes from elsewhere, outages and recovery.
 *
 * The `/api/recipes` handlers are registered when this is called, and MSW
 * prefers handlers registered later: register overrides for a test after
 * creating the scope. With several scopes in one test, the handlers of the
 * last one answer every request.
 */
export function createTestRecipeScope(options: TestRecipeScopeOptions = {}) {
  const store = new Map(
    (options.recipes ?? []).map((recipe) => [recipe.id, { ...recipe }]),
  )
  let txid = 0
  let withholdConfirmations = false
  let sync: SyncParams | null = null
  let context: RecipeCollectionContext | null = null
  const requests: Array<{ method: string; recipe: unknown }> = []

  server.use(
    http.get('*/api/recipes', ({ request }) => {
      const id = new URL(request.url).searchParams.get('id') ?? ''
      const recipe = store.get(id)
      return recipe
        ? HttpResponse.json(recipe)
        : HttpResponse.json({ error: 'Nicht gefunden.' }, { status: 404 })
    }),
    http.post('*/api/recipes', async ({ request }) => {
      const form = await request.formData()
      const recipe = recipeSchema.parse(JSON.parse(String(form.get('recipe'))))
      requests.push({ method: 'POST', recipe })
      store.set(recipe.id, recipe)
      return HttpResponse.json({ txid: ++txid })
    }),
    http.put('*/api/recipes', async ({ request }) => {
      const form = await request.formData()
      const recipe = recipeSchema.parse(JSON.parse(String(form.get('recipe'))))
      requests.push({ method: 'PUT', recipe })
      const current = store.get(recipe.id)
      const expected = Number(form.get('expectedRevision'))
      if (current && (current.revision ?? 1) !== expected)
        return HttpResponse.json({ error: 'Konflikt.' }, { status: 409 })
      store.set(recipe.id, recipe)
      return HttpResponse.json({ txid: ++txid })
    }),
    http.delete('*/api/recipes', async ({ request }) => {
      const { id } = (await request.json()) as { id: string }
      requests.push({ method: 'DELETE', recipe: { id } })
      store.delete(id)
      return HttpResponse.json({ txid: ++txid })
    }),
  )

  function deliver(
    messages: Array<ChangeMessageOrDeleteKeyMessage<Recipe, string>>,
  ) {
    if (!sync) throw new Error('The recipe stream has not started.')
    sync.begin()
    messages.forEach((message) => sync?.write(message))
    sync.commit()
  }

  function createInMemoryCollection(
    collectionContext: RecipeCollectionContext,
  ): RecipeCollection {
    context = collectionContext
    // Confirms a persisted mutation like the stream would deliver it.
    const confirm = async (
      persisted: Promise<{ txid: number }>,
      message: ChangeMessageOrDeleteKeyMessage<Recipe, string>,
    ) => {
      const result = await persisted
      // Like the ElectricSQL collection when the stream never delivers the txid.
      if (withholdConfirmations)
        throw new TimeoutWaitingForTxIdError(result.txid, 'recipes')
      deliver([message])
      return result
    }
    const collection = createCollection<Recipe, string>({
      gcTime: 0,
      getKey: (recipe) => recipe.id,
      onDelete: ({ transaction }) => {
        const { original } = transaction.mutations[0]
        return confirm(collectionContext.persist.delete(original.id), {
          type: 'delete',
          value: original,
        })
      },
      onInsert: ({ transaction }) => {
        const { metadata, modified } = transaction.mutations[0]
        return confirm(collectionContext.persist.insert(modified, metadata), {
          type: 'insert',
          value: modified,
        })
      },
      onUpdate: ({ transaction }) => {
        const { metadata, modified } = transaction.mutations[0]
        return confirm(collectionContext.persist.update(modified, metadata), {
          type: 'update',
          value: modified,
        })
      },
      startSync: false,
      sync: {
        sync: (params) => {
          sync = params
          if (options.collection !== 'loading') stream.deliver()
          return () => {
            sync = null
          }
        },
      },
    })
    return collection as unknown as RecipeCollection
  }

  const stream = {
    /** Delivers the server's recipes and marks the collection ready. */
    deliver() {
      deliver(
        [...store.values()].map((value) => ({
          type: 'insert' as const,
          value,
        })),
      )
      sync?.markReady()
      if (options.synced !== false) context?.reportSynced()
    },
    /** A change made elsewhere, for example in another tab. */
    upsert(recipe: Recipe) {
      const type = store.has(recipe.id) ? 'update' : 'insert'
      store.set(recipe.id, recipe)
      deliver([{ type, value: recipe }])
    },
    /** A deletion made elsewhere. */
    remove(id: string) {
      const recipe = store.get(id)
      if (!recipe) return
      store.delete(id)
      deliver([{ type: 'delete', value: recipe }])
    },
    /**
     * The server keeps storing changes, but the stream no longer delivers
     * them, so saves end with a confirmation timeout.
     */
    withholdConfirmations() {
      withholdConfirmations = true
    },
    /** The stream reports a fully synchronized state. */
    synced() {
      context?.reportSynced()
    },
    /** The stream fails until `recover()`. */
    fail() {
      context?.reportFailure(new Error('Recipe stream failed in a test.'))
    },
    /** The stream recovers and reports a synchronized state again. */
    recover() {
      context?.reportSynced()
    },
  }

  const scope = createRecipeScope('test-session', createInMemoryCollection)
  return {
    scope,
    stream,
    /** Recipes the server holds after the test's changes. */
    serverRecipes: () => [...store.values()],
    /** Recipe API calls in order, with the sent recipe or ID. */
    requests,
  }
}
