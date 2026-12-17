# Tasks

## 1. Outage detection in the recipe scope

- [x] 1.1 In `src/db/collections.ts`, report a transient synchronization failure from the `fetchClient` wrapper when `fetch` rejects without an aborted request signal or the response status is 500 or higher, and keep rethrowing or returning so ElectricSQL retries (design D1). Verify with new `collections.test.ts` cases: a network error (`HttpResponse.error()`) and a 502 each set `failed: true`, and a later up-to-date response clears it.
- [x] 1.2 Log and notify listeners only when the status changes to failed, and ignore requests aborted by `dispose()` (design D2). Verify with tests: three consecutive failed attempts log once, and disposing during a running shape request reports no failure.
- [x] 1.3 Cap the shape stream's backoff at `maxDelay: 10000` (design D5). Verify by asserting the passed `backoffOptions` in a unit test of `createElectricRecipeCollection`, or with fake timers that the retry after a long outage happens within 10 s.

## 2. Stored but unsynchronized changes

- [x] 2.1 Add `RecipeSyncPendingError` and map `TimeoutWaitingForTxIdError` to it in `createRecipe`, `updateRecipe` and a new scope `deleteRecipe` (design D4). Verify with `collections.test.ts` cases in which the server answers with a txid that the stream never delivers: each call rejects with `RecipeSyncPendingError`, and its message contains no "txId".
- [x] 2.2 In `RecipeForm` and `RecipeEditorPage`, treat `RecipeSyncPendingError` as a completed save: no unsaved state, no resubmission, and the feedback "Rezept gespeichert. Es erscheint, sobald die Synchronisierung wieder läuft." with the normal navigation. Verify with component tests through `createTestRecipeScope`, with a helper option for a confirmation that never arrives, for both a new recipe and an edit.
- [x] 2.3 In `RecipeViewPage`, delete through `scope.deleteRecipe` and handle `RecipeSyncPendingError` by navigating to the overview with a deletion notice instead of an error. Verify with a component test.

## 3. End-to-end and documentation

- [x] 3.1 Enable J6 in `e2e/synchronization.spec.ts`: remove `test.fixme` and the defect comment. Add a step that starts a save after ElectricSQL stopped and expects the blocked-change message, not a timeout. Verify with `npm run test:e2e`, and with the journey failing when task 1.1 is reverted locally.
- [ ] 3.2 Run `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, `npm run test`, `npm run test:integration` and `npm run test:e2e`, and verify all pass, including on the pull request's CI checks.

## Workflow follow-up

- Archive the change on the feature branch and sync specs before merging the pull request.
- Rebase this branch onto `master` after `rebuild-test-strategy` is merged.
