# Design

## Context

Both import dialogs run through `useRecipeImport`, which tracks one running
import with a `running` ref and a `pending` state. The dialogs ignore
`onOpenChange`, Escape and outside clicks while `pending` is true, and the
cancel button is disabled. `importRecipe` and `importRecipePhoto` in
`src/db/collections.ts` share `postRecipeImport`, which only uses the scope's
own abort signal (aborted when the session scope is disposed). On the server,
`recognizeRecipe` bounds the recognition call with `AbortSignal.timeout`
only. srvx, the Node server under TanStack Start, aborts `request.signal`
when the client closes the connection.

## Goals / Non-Goals

**Goals:**

- One cancellation path for link and photo imports, owned by the hook.
- No draft change, error or confirmation prompt after a cancelled import.
- Stop the recognition call when the client goes away.

**Non-Goals:**

- Server-side abort propagation for the link import: its page fetches are
  already bounded to 10 s by `safeFetch`.
- A separate cancel control for the automatic shared-link import, which has
  no dialog; leaving the page still cancels it through the hook.
- Refunding rate limit slots for cancelled imports.

## Decisions

### 1. Per-import abort controller in `useRecipeImport`

`execute` creates an `AbortController` for each import and keeps it in a ref.
A new `cancel()` aborts it, clears `pending` and the error, and releases the
double-start guard. The signal is passed to `scope.importRecipe(link, signal)`
and `scope.importRecipePhoto(photo, signal)`; `postRecipeImport` combines it
with the scope signal through `AbortSignal.any`.

After the request settles, `execute` checks whether its own controller was
aborted, both on success (before storing the draft) and on failure. If so, it
returns a new `'cancelled'` outcome without touching the draft, the error or
the feedback. This covers late responses and responses already parsed when
the user cancels, without a new error class. A ref holding the current
controller makes sure a settled, cancelled import cannot reset the state of a
newer import started after it.

The photo path checks the signal after downscaling, before sending, so a
cancel during downscaling sends nothing.

Alternative: keep the dialogs locked and only ignore late results. Rejected:
the request would keep running and still consume recognition tokens.

### 2. Dialogs close and cancel

Both dialogs accept closing while pending: `onOpenChange(false)`, Escape and
outside clicks call `cancel()` and close the dialog. The cancel button stays
enabled while pending. The photo pickers and the link submit stay disabled
while pending, so a second import still cannot start. Closing an idle dialog
is unchanged.

### 3. Unmount cancels

`RecipeImportSection` cancels a running import in an effect cleanup, so
leaving `/new` neither stores a draft later nor leaves a request running.

### 4. Server stops the recognition call

`postRecipePhotoImport` passes `request.signal` to `recognizeRecipe`, which
combines it with its timeout through `AbortSignal.any`. When the request
signal is aborted, the route logs `Foto-Import abgebrochen` at info level
instead of a failure warning and answers with an empty `499` response, the
common status for a request closed by the client; nobody reads it. The rate
limit slot is taken before the photo is read, so a cancelled import still
counts.

Alternative: a separate cancel endpoint. Rejected: the closed connection
already carries the information, and an endpoint would need its own
authentication and import identifiers.

## Risks / Trade-offs

- [TanStack Start might not forward the srvx request signal] -> Verify in an
  end-to-end check with a slow stub. If the signal never fires, the server
  finishes the call and discards the result; the client behavior is
  unaffected.
- [A cancel shortly before success may still have consumed tokens] ->
  Accepted; the result is ignored and the limits still count it.
- [Several cancelled scans in a row use up the per-user limit] -> Accepted and
  intended, so cancelling cannot be used to get around the limits.
