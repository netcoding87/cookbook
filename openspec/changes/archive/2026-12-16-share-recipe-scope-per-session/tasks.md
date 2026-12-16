# Tasks

## 1. Session-level recipe scope

- [x] 1.1 Set `gcTime: 0` on the recipe collection in `createRecipeScope` and verify with a focused test in `src/db/collections.test.ts` that the collection is not cleaned up after its last subscriber unsubscribes and the GC period elapses (fake timers), but is cleaned up by `dispose()`
- [x] 1.2 Add `RecipeScopeProvider` and `useRecipeScopeContext()` that create the scope from `sessionId` in an effect and dispose it on unmount or session change; verify with co-located tests that one scope is created per session, it is disposed on unmount, and a changed session id disposes the old scope before exposing the new one
- [x] 1.3 Render `RecipeScopeProvider` inside `SignedInContent` within the `SignedInContext` provider, and verify with a test that the scope survives session revalidation (`busy`) without being recreated

## 2. Signed-in routes use the shared scope

- [x] 2.1 Switch `SignedInRecipes`, `SignedInRecipeView` and `SignedInRecipeEditor` to `useRecipeScopeContext()` and remove `useRecipeScope`; verify with a test that navigating overview -> recipe -> overview reuses the same scope and shows recipes without "Rezepte werden geladen …"
- [x] 2.2 Update existing tests that rely on a scope per route (`AuthenticatedApp.test.tsx`, `RecipesPage.test.tsx` and wrapper tests) and verify `npm run test` passes, including the session switch and delayed previous-session response scenarios
- [x] 2.3 Add a test that a failed save from the editor rolls back its optimistic change, so the overview of the shared collection shows no phantom or modified recipe

## 3. Reading view without redundant load

- [x] 3.1 Let `RecipeViewPage` render the synchronized recipe immediately when the session has completed its first synchronization, show the unavailable state when the synced collection lacks the recipe, and keep the `loadRecipe` path only before the first synchronization; verify with tests for synced-present, synced-missing, direct navigation before sync, and stale read during a synchronization failure
- [x] 3.2 Verify with a test that `RecipeEditorPage` still loads the fresh saved recipe as its edit baseline and rejects stale edits as before

## 4. Integration and documentation

- [x] 4.1 Update `AGENTS.md` (scope per verified session shared across signed-in routes) and the README if it describes recipe synchronization; verify the text matches the implementation
- [x] 4.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build` and verify all pass
- [x] 4.3 Verify in a headless browser against a throwaway local stack that returning from a recipe, the editor, and the settings (also after more than five minutes) to the overview shows recipes without a loading state, and that signing out and in as another user shows only that user's recipes

## Workflow follow-up

- Archive the change on the feature branch after implementation and review, before merging to `master`.
