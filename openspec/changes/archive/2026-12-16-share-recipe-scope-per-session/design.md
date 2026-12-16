# Design

## Context

See proposal.md - Why. Relevant current state:

- `createRecipeScope(sessionId)` (`src/db/collections.ts`) builds an Electric
  collection with `startSync: false`, a per-scope random `scope` query
  parameter, the `X-Cookbook-Session` header, a sync status store, and an
  `AbortController`. `dispose()` aborts requests and calls
  `collection.cleanup()`.
- `useRecipeScope()` creates such a scope in a `useEffect` and disposes it on
  unmount. `SignedInRecipes`, `SignedInRecipeView` and `SignedInRecipeEditor`
  each call it, so every route has its own collection.
- `SignedInContent` is rendered with `key={session.id}` and stays mounted
  during session revalidation: it hides private content with
  `display: none`/`inert` instead of unmounting it. Its lifetime therefore
  already matches "one verified session in this tab".
- TanStack DB cleans up a collection without subscribers after `gcTime`
  (default 5 minutes). After cleanup, a new subscriber restarts the initial
  synchronization from scratch.
- `RecipeViewPage` renders the recipe from the collection but additionally
  waits for `scope.loadRecipe(id)` before leaving its loading state.
  `RecipeEditorPage` uses `loadRecipe` to obtain the current saved recipe and
  revision as the edit baseline.

## Goals / Non-Goals

**Goals:**

- One recipe scope per verified session in a tab, shared by all signed-in
  recipe routes.
- No recipe loading state after the session's first synchronization when
  navigating between signed-in pages.
- Unchanged session isolation, caching rules, and mutation blocking.

**Non-Goals:**

- Persisting recipes across reloads or tabs (no IndexedDB/offline storage).
- Restyling the initial loading state (spinner vs. skeleton).
- Changing the editor's fresh-load baseline for concurrent edit detection.

## Decisions

### Session-level scope provider inside `SignedInContent`

Add a `RecipeScopeProvider` rendered inside `SignedInContent` (inside the
`SignedInContext` provider, so it can read `sessionId`) and a
`useRecipeScopeContext()` hook. The provider creates the scope with
`createRecipeScope(sessionId)` and disposes it on unmount or `sessionId`
change. Because `SignedInContent` is keyed by session id, a session change
unmounts the provider and disposes the old scope before the new one exists,
which preserves the existing isolation scenarios ("Switch accounts in the
same tab", "Delayed response from a previous session").

The three signed-in wrappers read the scope from context instead of creating
one. While the provider has not created its scope yet (first effect tick),
they render the existing `<Loading />`; this only happens once per session.

Alternatives considered:

- A module-level cache keyed by session id: survives unmounts without a
  provider, but needs manual invalidation on sign-out and account changes and
  risks leaking a previous session's scope. Rejected in favor of tying the
  lifetime to the already session-keyed component tree.
- Hoisting into the router context or a route loader: the `_app` route is
  client-only and session state lives in `AuthenticatedApp`, not in the
  router, so the scope would have to be rebuilt from auth state there.
  Rejected as more indirection for the same lifetime.

### Create the scope in an effect, not during render

Keep creation in `useEffect` (with `useState` holding the instance) so React
StrictMode's double mount disposes the first instance cleanly and no scope is
created and leaked during a discarded render. The cost is the one-tick
`<Loading />` at session start, which is acceptable.

### Disable idle garbage collection for the recipe collection

Set `gcTime: 0` on the recipe collection, which disables TanStack DB's idle
cleanup. Otherwise a user staying longer than five minutes on settings or the
about page would return to an empty, restarting collection. The scope's
`dispose()` remains the single cleanup path and is driven by the session
lifetime. Memory use is bounded by one user's recipes without original
images, which are already held while the overview is open.

Alternative considered: keep a permanent `useLiveQuery` subscription in the
provider. It achieves the same effect implicitly; an explicit configuration
documents the intent better.

### Reading view uses synchronized data once the session has synced

`RecipeViewPage` no longer blocks on `loadRecipe` when the session has
completed its first synchronization (`syncStatus.synced`):

- Synced and the recipe is in the collection: render it immediately.
- Synced and the recipe is missing: show the existing "unavailable" state.
- Not yet synced (direct navigation or reload on `/:id`): keep the current
  behavior, including `loadRecipe` for the loading and error states.

The synchronized collection is authoritative for the session's own recipes,
so an extra request adds latency without adding information. Synchronization
failures keep their existing stale-read handling.

### Editor keeps its fresh load

`RecipeEditorPage` continues to call `loadRecipe` for an existing recipe. The
fresh saved recipe and revision are the baseline for stale-edit rejection; the
shared scope only removes the initial synchronization wait, not this request.

### Unchanged transport and caching

The Electric URL, per-scope random `scope` parameter, session header,
`cache: 'no-store'` fetches, and server-side no-store headers stay as they
are. A longer-lived scope means a longer-lived shape stream, not a cached
response.

## Risks / Trade-offs

- [A long-lived stream keeps a connection open on non-recipe pages] ->
  Electric live requests are long-polls with small idle cost; this is the
  intended usage of a synchronized collection.
- [Stale state from a failed earlier page leaks into later pages] -> Sync
  status is now per session by design, which matches the existing specs.
  Recovery clears it for all pages at once.
- [Optimistic insert/update from the editor is visible in the overview before
  persistence] -> TanStack DB rolls back failed transactions. Covered by a
  test that a failed save does not leave a phantom recipe in the shared
  collection.
- [Session change while a mutation is in flight] -> `dispose()` aborts the
  scope's requests and `mutate` rejects after disposal, unchanged from today.
- [Hidden private content during revalidation keeps syncing] -> Already the
  case for the mounted route today; content stays hidden and inert until the
  session is verified, and a changed session remounts the tree.

## Migration Plan

Client-only refactor, shipped with the normal image release. No data or API
migration. Rollback by reverting the change.
