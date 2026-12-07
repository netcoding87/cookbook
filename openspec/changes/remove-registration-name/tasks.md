# Tasks

## 1. Account data and authentication

- [x] 1.1 Generate a Drizzle-managed data migration replacing existing user
  names with their account emails; test migration of existing accounts and
  verify credentials, verification status, recipes, and avatars are unchanged.
- [x] 1.2 Enforce the email-as-name invariant through supported Better Auth
  integration points; test direct sign-up with a different supplied name,
  email normalization, and attempts to update a separate name.
- [x] 1.3 Document the data migration, backup requirement, and rollout
  considerations in the relevant project documentation; verify the documented
  migration procedure matches the deployment workflow.

## 2. Registration and avatar

- [x] 2.1 Remove the registration name field and supply the email to the
  authentication client; test registration, verification notice, and errors
  without a name input.
- [x] 2.2 Derive the avatar fallback from the first email character in header
  and settings; test both locations and existing custom and provider image
  precedence, including image failures.

## 3. Integration verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`; report any pre-existing failures.
- [x] 3.2 Verify registration and avatar fallback locally with a test account,
  and verify a migrated account can still sign in.
