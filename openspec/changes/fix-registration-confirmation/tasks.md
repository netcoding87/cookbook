# Tasks

## 1. Registration confirmation

- [x] 1.1 Add a regression test that registers successfully, simulates a session
  refresh, and verifies that the notice survives until the user returns to
  sign-in; confirm it fails before the fix.
- [x] 1.2 Preserve the unauthenticated page state during session checks and
  update the notice to explain the verification email and activation step;
  verify the registration regression and resend flow pass.
- [x] 1.3 Test visibility-driven revalidation and verify that the notice
  survives while loading and error states remain accessible and authentication
  controls are non-interactive during the check.
- [x] 1.4 Verify failed registration still reports an error and unverified or
  unresolved sessions cannot access protected content in focused auth tests.

## 2. Integration verification

- [x] 2.1 Run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`; report any pre-existing failures.
- [x] 2.2 Verify the local registration flow shows the notice after the session
  refresh and that its return-to-sign-in action works.
