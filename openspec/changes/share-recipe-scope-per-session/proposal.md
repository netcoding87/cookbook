# Proposal

## Why

Every signed-in recipe route (overview, recipe view, recipe editor) creates its
own recipe scope with a new TanStack DB collection and Electric shape stream,
and disposes it when the route unmounts. Returning to the overview from any
other page therefore discards all synchronized recipes and starts a full
initial synchronization again, showing a spinner followed by "Rezepte werden
geladen …" every time. This defeats the purpose of a synchronized local
collection. It also weakens the existing guarantee that already synchronized
recipes stay readable during a synchronization failure: a page opened after
the failure starts from an empty collection.

## What Changes

- Create the recipe scope (collection, shape stream, synchronization status,
  recipe API helpers) once per verified session in the signed-in shell and
  share it with all signed-in recipe routes, instead of creating one per route.
- Keep the collection alive while the session lasts, including on pages that
  do not read recipes (settings, about), by disabling TanStack DB's idle
  garbage collection for this collection. The scope is still disposed when the
  session ends or changes.
- Returning to the overview, opening a recipe, or opening the editor shows
  already synchronized recipes immediately without a new initial
  synchronization or loading indicator. Only the first synchronization of a
  session shows a loading state.
- Synchronization status (failed, synced) becomes a property of the session
  rather than of the current page, so the stale warning and mutation blocking
  behave consistently across navigation.
- Out of scope: the visual design of the remaining initial loading state
  (single spinner vs. skeleton tiles). That will be handled in a separate
  change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: adds a requirement that synchronized recipes persist
  across in-app navigation within the same verified session, so pages do not
  reload or show a loading state for data that is already synchronized.

## Impact

- `src/components/auth/useRecipeScope.ts`: replaced by a session-level
  provider and a context hook.
- `src/components/auth/SignedInContent.tsx`: hosts the recipe scope provider
  inside the session-keyed signed-in shell.
- `src/components/auth/SignedInRecipes.tsx`, `SignedInRecipeView.tsx`,
  `SignedInRecipeEditor.tsx`: read the shared scope instead of creating one.
- `src/db/collections.ts`: collection configured without idle garbage
  collection; `dispose()` remains the only cleanup path.
- Tests for the signed-in wrappers and `AuthenticatedApp` that rely on a scope
  per route.
- No API, database, or dependency changes. The Electric endpoint, session
  header, and no-store caching rules stay unchanged.
