# Design

## Context

See proposal.md for the defect. The relevant current state:

- `createElectricRecipeCollection` (`src/db/collections.ts`) passes a
  `fetchClient` wrapper to the ElectricSQL shape stream:
  - It adds `cache: 'no-store'` and calls `reportSynced()` on every successful
    response that carries `electric-up-to-date`.
  - `onError` calls `reportFailure()`, but the ElectricSQL client
    (`@electric-sql/client` 1.5.28) invokes it only for non-retryable 4xx
    responses. Network errors and 5xx responses are retried with backoff
    and `maxRetries: Infinity`, and are never surfaced.
- The proxy `/api/electric/recipes` answers 502 when ElectricSQL cannot be
  reached and passes ElectricSQL's own 5xx responses through.
- The recipe scope's sync status (`failed`, `synced`) already drives the
  stale warning, the disabled controls, and the guards in `mutate`,
  `setRecipeShare` and the imports. `reportSynced()` clears `failed`.
- Saves go through `collection.insert` or `collection.update`, and deletions
  through `collection.delete(...).isPersisted.promise`. The persist handlers
  return `{ txid }`. `@tanstack/electric-db-collection` then waits for that
  txid in the stream and rejects with `TimeoutWaitingForTxIdError` after
  5 s, which rolls back the optimistic change. `RecipeForm` and
  `RecipeViewPage` show `error.message`, hence the raw "Timeout waiting for
  txId" text.

## Goals / Non-Goals

**Goals:**

- Make an unreachable ElectricSQL visible through the existing failure state,
  so that the existing warning and the existing blocking apply.
- Report a change that the server stored but synchronization did not deliver
  as stored, with a user-facing message.

**Non-Goals:**

- Changing the ElectricSQL client's retry behavior beyond the maximum
  backoff delay (D5).
- Offline support or queueing changes during an outage.
- Detecting outages of the app server itself. Session revalidation already
  covers it.

## Decisions

### D1 Detect outages in the existing `fetchClient` wrapper

The wrapper marks synchronization as failed in two cases: `fetch` rejects
while the request's own signal is not aborted, or the response status is
500 or higher. In both cases it still rethrows the error or returns the
response, so the ElectricSQL client keeps retrying unchanged. The next
successful up-to-date response clears the failure through `reportSynced()`,
as it does today.

Alternatives considered:

- `backoffOptions.onFailedAttempt`: it fires per retry but carries no error
  or status, so cancellation and 4xx cannot be told apart.
- A finite `maxRetries`: the stream would stop for good and would need a
  manual restart. That is a recovery path the app does not have.
- A separate health check of ElectricSQL: an extra endpoint and polling,
  while the stream already reports the facts.

### D2 Report a failure once per outage

The scope gains a transient-failure report next to `reportFailure`. It logs
and notifies listeners only when the status changes from not failed to
failed, so a retry loop with backoff does not flood the console. A request
the scope aborted on `dispose()` is never reported (spec: "The application
cancels synchronization itself").

### D3 No grace period before the warning

The first failed attempt shows the warning. A brief network interruption may
then show the warning for one backoff interval. That is accurate: changes
would not be confirmed during that time. A grace period would reopen the
window in which saves end in a timeout.

### D4 A dedicated outcome for a stored but unsynchronized change

`createRecipe`, `updateRecipe` and a new scope `deleteRecipe` catch
`TimeoutWaitingForTxIdError` and throw `RecipeSyncPendingError`, a new
exported class next to `RecipeConflictError`:

- `RecipeForm` treats it as a completed save:
  - It clears the unsaved state and calls `onSaved` with a flag that the
    confirmation is pending.
  - `RecipeEditorPage` then sets the feedback "Rezept gespeichert. Es
    erscheint, sobald die Synchronisierung wieder läuft." instead of the
    success message, and navigates as after a normal save.
- `RecipeViewPage` uses `scope.deleteRecipe`. It navigates to the overview
  with the corresponding deletion notice instead of showing an error.

Closing the form prevents a second submission of the same recipe ID, which
the server would reject. The optimistic change is rolled back by the
collection. The list therefore shows the stored change only after the
stream recovers, which matches the message.

The alternative was to keep the form open with an informational message.
It was rejected because a second save would fail with a revision conflict
or a duplicate ID.

### D5 Cap the retry delay at 10 s

The ElectricSQL client doubles its retry delay from 1 s up to 32 s. After a
longer outage, recovery would therefore show up only up to 32 s late, and
saving stays blocked for that time although the service is back. Setting
`backoffOptions` to `{ initialDelay: 1000, maxDelay: 10000, multiplier: 2 }`
shows recovery within about 10 s. While ElectricSQL is down, that costs one
proxy request every 10 s per open session, which is negligible for this
app.

The alternative was to keep the default and wait longer in J6. It was
rejected because users would also wait up to half a minute.

## Risks / Trade-offs

- **[Risk] Short-lived 5xx answers raise the warning briefly.** → This is
  accepted by D3. The warning clears automatically on the next up-to-date
  response.
- **[Risk] A txid timeout without an outage, for example from a slow stream,
  is also reported as "stored".** → That is correct: the server returned a
  txid only after the commit.
- **[Risk] The edited recipe's reading view shows the previous version after
  a pending save.** → The stale warning is visible at the same time, and the
  new version appears on recovery.
- **[Trade-off] ElectricSQL's backoff decides how fast recovery is
  detected.** → D5 caps the delay at 10 s. J6 waits up to 30 s.
