# Design

## Context

See proposal.md - Why. Success texts live in three shapes today:

- `RecipeFeedbackContext` (provided in `SignedInContent`) carries the recipe
  save and pending-deletion message across navigation; `RecipesPage` and
  `RecipeViewPage` render it, and several handlers clear it manually.
- Local `message` state in `AvatarSettings`, `PasswordSettings` and
  `AuthPage` (`verificationMessage`).
- `RecipeSharingControls` creates its own toaster (`bottom-end`, 3 s,
  `max: 1`) for "Link kopiert.".

The Chakra `Provider` is rendered in `src/routes/__root.tsx` for every route,
including the auth pages and the shared recipe page.

## Goals / Non-Goals

**Goals:**

- One toaster instance and one toast rendering for the whole application.
- Fire success feedback at the place where the request succeeds, without
  shared React state.

**Non-Goals:**

- Toasts for errors, loading states or progress (promise toasts).
- Toast actions (undo, retry) or changes to error presentation.

## Decisions

### Upstream toaster snippet, rendered once in the root

Add Chakra's `toaster` snippet as `src/components/ui/toaster.tsx` (exporting
`toaster` and `Toaster`) via the Chakra CLI, and render `<Toaster />` inside
the `Provider` in `__root.tsx`. The snippet keeps its upstream code and
formatting; it only gains the region label `Benachrichtigungen` and
`data-print-hide` (both previously set on the sharing controls' toaster), so
the region is announced in German and toasts are not printed.

- Alternative: a feedback context/hook of our own. Rejected: `createToaster`
  already returns a module-level store that any code can call, which is the
  documented Chakra pattern and needs no provider.
- Because the toaster lives outside the router outlet, a toast created
  immediately before `navigate()` survives the route change, which replaces
  the reason for `RecipeFeedbackContext`.

### Thin helper for consistent feedback

Add `src/lib/feedback.ts` with `notifySuccess(title)` and
`notifyPending(title)` that call `toaster.create` with the shared types and
durations (`success` with 5 s instead of the snippet default of 2 s, which is too short to read after a navigation, `info` with a
duration of 20 s for stored-but-unsynchronized changes). Call
sites never pass types or durations directly, which keeps the rule from
`action-feedback` in one place and gives tests one module to observe.

- Alternative: call `toaster.create` everywhere. Rejected: durations and
  types would drift.

### Remove `RecipeFeedbackContext`

`RecipeEditorPage.onSaved` calls `notifySuccess` or `notifyPending`
(`syncPendingSavedMessage`) before navigating; `RecipeViewPage` deletion
calls `notifyPending(syncPendingDeletedMessage)` when the deletion is
pending. All `feedback.setMessage('')` calls, the provider in
`SignedInContent`, the context file and its wrapper in `src/test/render.tsx`
are removed. Clearing is no longer needed because toasts expire.

### Confirm deletion only after the server and stream confirmed it

`collection.delete` removes the recipe optimistically, but `deleteRecipe`
already awaits `isPersisted` (server response and txid in the stream, up to
5 s). We keep that: on success the view calls `notifySuccess('Rezept wurde
gelöscht.')` (or `notifyPending` on a txid timeout) and navigates; on failure
TanStack DB rolls the deletion back, the dialog stays open and shows an error
alert above its actions, and confirming again retries.

- Alternative: navigate immediately and report a failure with a toast in the
  list. Rejected: it shows a success that can turn out false, makes the
  recipe reappear unexplained in the list and would turn a failure into a
  toast, against `error-presentation`.

### Remove the lifted password confirmation state

`passwordChanged` / `onPasswordChange` were lifted from `PasswordSettings`
through `SettingsPage`, `SignedInContext`, `SignedInContent` up to
`AuthenticatedApp` only so the inline confirmation survived the settings
remount during the session refetch after a password change. The toaster lives
outside that tree, so `PasswordSettings` calls `notifySuccess` itself and the
lifted state and props are removed.

### Replace the sharing controls' local toaster

`RecipeSharingControls` uses `notifySuccess('Link kopiert.')`. Its
`toaster.dismiss()` calls before an action are dropped; with a global toaster
they would also close unrelated toasts. The `max: 1` behavior of the local
toaster is not carried over globally; the snippet default applies.

### Placement and session boundaries

Keep the snippet's `bottom-end` placement (already used by the share link
toast; Chakra centers toasts on small viewports). Toasts contain only generic
confirmation texts and no recipe or account data, so they need not be cleared
on sign-out.

## Risks / Trade-offs

- [Toast is overlooked] → Only confirmations become toasts; anything the
  user must act on stays inline per `action-feedback` and
  `error-presentation`.
- [Pending-sync message expires before it is read] → Longer `info` duration;
  the overview's stale/synchronization state remains visible independently.
- [Component tests rely on inline text] → `renderPage` renders `<Toaster />`
  so tests keep asserting visible text (via `findByText`); tests that only
  need to know a toast was requested can spy on `src/lib/feedback.ts`.
- [E2E assertion timing] → The recipe journey asserts the toast text right
  after saving, well inside the toast duration.
