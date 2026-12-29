# Design

## Context

`AuthenticatedApp` renders the deletion confirmation from component state
(`deletionResult`) instead of the signed-in shell, so the URL stays at
`/settings` and the view uses a plain `Container` outside the application
frame. The notification email text lives separately in `src/routes/api.auth.$.ts`.
The shared frame pieces `AppShell`, `AppHeader` and `AppPanel`
(`src/components/AppLayout.tsx`) are already composed without an account
menu by `SharedRecipePage`.

## Goals / Non-Goals

**Goals:**

- Reuse the existing frame and empty state layout; no new layout primitives.
- One source for the farewell text, used by client and server.

**Non-Goals:**

- Changing the deletion flow, its session handling, or its API response.
- Changing `AuthPage`, for example to open registration directly.

## Decisions

- **Frame:** Render `<AppShell><AppHeader /><AppPanel>` around the
  confirmation, as the shared recipe page does. `AppHeader` without
  `accountMenu` shows brand and theme selection only, which fits a user who
  no longer has a session. Without `homeLink`, the brand is no link into the
  signed-in app.
- **Shared text:** A small module, e.g. `src/lib/account-deletion-copy.ts`,
  exports the farewell paragraphs (and the email subject). The email joins the
  paragraphs with blank lines; the page renders one `Text` per paragraph. The
  module holds only plain strings so it bundles into both client and server.
  Alternative: copy the text into both places. Rejected because the two texts
  have already drifted apart.
- **Presentation:** An empty state layout (Chakra `EmptyState`, like
  `RecipeEmptyState`) with the illustration, heading "Konto gelöscht" (h1)
  and the farewell text. `ErrorState` is not used, because a farewell is not
  an error and must not be announced as an alert. The paragraph text keeps
  `role="status"` so the result is announced after the dialog closes.
- **Illustration:** A new local SVG `public/illustrations/account-deleted.svg`
  in the style of the existing unDraw illustrations, with colors aligned to
  them. It is purely decorative, because the heading and text carry the
  whole message, so it gets `alt=""` as WCAG recommends for decorative
  images, consistent with `ErrorState` and `RecipeEmptyState`. Alternative: a
  descriptive alt text. Rejected because screen readers would announce
  redundant content before the heading.
- **Email failure:** The existing inline `role="alert"` text stays below the
  farewell text; failures never become toasts.
- **Action:** "Zur Anmeldung" stays the only action. It is a router link to
  `/` (a `Button` rendered as `RouterLink`, like the not-found page) that also
  resets `deletionResult`, so the address no longer stays at `/settings` once
  the sign-in form shows. `/` and `/settings` share the `_app` layout, so
  `AuthenticatedApp` stays mounted while the link navigates. After sign-in the
  user lands on the recipe overview instead of the settings page. It is centered below the text like the actions
  of `ErrorState`, not placed with `FormActions`, whose right alignment does
  not fit the centered empty state layout.
- **Scroll position:** The confirmation replaces the settings page in place,
  so it scrolls the window to the top when it appears; otherwise it would
  open at the settings page's scroll position with the header cut off.
- **No route:** The confirmation stays state-driven. A dedicated route would
  lose `notificationSent` on reload and be reachable without a deletion.

## Risks / Trade-offs

- [The URL stays `/settings`; a reload shows sign-in there] → Accepted; the
  session is gone either way, and sign-in is the expected next step.
- [Illustration license] → Use an unDraw illustration (free license, already
  used in the project) and keep it as a local asset.

## Open Questions

- The exact motif of the illustration is chosen during
  implementation.
