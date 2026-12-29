# Tasks

## 1. Shared farewell text

- [x] 1.1 Add `src/lib/account-deletion-copy.ts` with the email subject and the farewell paragraphs taken from the current notification email, and verify with a co-located unit test that the email body joins the paragraphs with a blank line
- [x] 1.2 Use the shared subject and text in the notification email in `src/routes/api.auth.$.ts`, and verify `src/lib/auth-deletion.integration.test.ts` asserts the email against the shared text and passes with `npm run test:integration`

## 2. Confirmation page

- [x] 2.1 Add `public/illustrations/account-deleted.svg` (unDraw style, colors aligned with the existing illustrations) and verify it renders in light and dark theme
- [x] 2.2 Render the deletion confirmation in `AuthenticatedApp` inside `AppShell`, `AppHeader` (no account menu) and `AppPanel` as an empty state with the decorative illustration (`alt=""`), the heading "Konto gelöscht", the shared farewell paragraphs, the inline email failure alert and a centered "Zur Anmeldung" action, and verify it manually in the running app
- [x] 2.3 Update `src/components/auth/AuthenticatedApp.test.tsx` to check the frame (theme selection present, no account menu), that the illustration is decorative (empty alt text, not exposed as an image), the heading, the shared text, the failure alert and the sign-in action, and verify with `npm run test`
- [x] 2.4 Make "Zur Anmeldung" a router link to the start page that also resets the confirmation, and verify with the component test (link to `/`) and in the running app that the address changes to `/` and the sign-in form shows

## 3. Verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build` and `npm run test:integration`, and verify all pass

## Workflow follow-up

- Archive the change on the feature branch before the pull request is merged.
- Open the pull request; the CI checks `checks`, `unit`, `integration` and `e2e` must pass.
