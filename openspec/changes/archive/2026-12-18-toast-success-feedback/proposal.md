# Proposal

## Why

Confirmations of successful requests (recipe saved, avatar saved or removed,
password changed, verification link sent) are rendered as plain text inside
the page. They stay visible until something clears them, compete with form
content, and the recipe save confirmation needs a dedicated context that five
places must reset manually so it survives navigation. Only the share link copy
uses a toast, with its own local toaster. A single, consistent toast-based
success feedback makes confirmations unobtrusive and removes that plumbing.

## What Changes

- Acknowledge successful user-initiated requests with a temporary toast from
  one application-wide toaster instead of inline status text: recipe save
  (create and edit), recipe deletion (informational when its
  synchronization is still pending), avatar save and removal, password change, verification link
  resend, and share link copy.
- Present "stored but not yet synchronized" outcomes as an informational
  toast that stays visible longer than a plain success confirmation.
- Keep the success toast visible across the navigation that follows a save.
- Report a failed recipe deletion inside the still-open confirmation dialog,
  above its actions, so confirming again retries it.
- Keep all failures (validation, request and action errors) inline as today;
  failures never produce a success toast. `error-presentation` is unchanged.
- Keep texts that describe a page state (password recovery requested, email
  verification instructions, synchronization warnings) inline; they are not
  request feedback.
- Remove the recipe feedback context and the local toaster in the sharing
  controls in favor of the shared toaster.

## Capabilities

### New Capabilities

- `action-feedback`: how the application acknowledges successful user actions
  (temporary toast, accessibility, persistence across navigation, outcome
  pending synchronization) and its boundary to inline error and state texts.

### Modified Capabilities

- `recipe-management`: the recipe form navigation acknowledges a successful
  save with a success toast that remains visible after returning to the list
  or reading view.
- `recipe-management`: deleting from the reading view confirms success with a
  toast and reports a failure in the open confirmation dialog.

## Impact

- New upstream Chakra snippet `src/components/ui/toaster.tsx`, rendered once
  in `src/routes/__root.tsx`.
- `RecipeEditorPage`, `RecipeViewPage`, `RecipesPage`, `RecipeImport`,
  `SignedInContent`: replace `RecipeFeedbackContext` with toasts; delete
  `RecipeFeedbackContext.ts`.
- `AvatarSettings`, `AvatarEditorForm`, `PasswordSettings`, `AuthPage`,
  `RecipeSharingControls`: success text replaced by toasts, error text
  unchanged.
- Test helper `src/test/render.tsx` and affected component tests; the e2e
  recipe journey keeps asserting the visible confirmation text.
- `AGENTS.md` conventions gain the success-toast rule. No API, schema or
  dependency changes (`@chakra-ui/react` already provides the toast).
