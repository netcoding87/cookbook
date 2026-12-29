# Proposal

## Why

After a user confirms account deletion, the app shows a bare white page with a
short text outside the application frame, while the confirmation email says
something different and more personal. The farewell should look like the rest
of the app and tell the user the same thing as the email.

## What Changes

- Present the account deletion confirmation inside the application frame
  (header with brand and theme selection, panel), like the public shared
  recipe view, without an account menu.
- Show a new decorative local illustration (hidden from assistive
  technology, as WCAG recommends for purely decorative images), the
  heading "Konto gelöscht" and the full text of the confirmation email below
  it.
- Define the farewell text once and use it for both the confirmation page and
  the confirmation email, so they cannot drift apart again.
- Keep the inline alert when the confirmation email could not be sent, and
  keep "Zur Anmeldung" as the only action, centered below the text.
- Out of scope: a dedicated route for the confirmation, a direct link to
  registration, and HTML emails.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: the "Delete one's own account" requirement gains how the
  deletion confirmation is presented and that its text matches the
  notification email.
- `action-placement`: a new placement exception centers the
  sign-in action of the account deletion confirmation.

## Impact

- `src/components/auth/AuthenticatedApp.tsx` (confirmation view) and its
  component tests.
- `src/routes/api.auth.$.ts` (notification email text) and its tests.
- A new shared text module under `src/lib/` and a new illustration in
  `public/illustrations/`.
- No API, database, or dependency changes.
