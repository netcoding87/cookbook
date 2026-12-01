# Tasks

## 1. Recovery backend

- [x] 1.1 Configure Better Auth reset emails, one-hour expiration, and session
  revocation using existing SMTP; verify integration tests cover valid resets,
  session revocation, old password rejection, and new password sign-in.
- [x] 1.2 Preserve neutral responses on unknown accounts and SMTP failures,
  with sanitized operator logging; verify integration tests compare responses
  and exercise failed delivery.
- [x] 1.3 Verify reset token expiry, single use, independently issued links,
  server-side password policy, and unchanged email verification state with
  focused integration tests.
- [x] 1.4 Protect recovery redirects and token-bearing responses and verify
  origin handling, cache and referrer protections, and production rate
  limiting with focused tests or documented configuration checks.
- [x] 1.5 Update the README for recovery, SMTP failure diagnosis, and any
  deployment considerations; verify the documentation matches the flow.

## 2. Recovery interface

- [x] 2.1 Add a sign-in recovery entry point and email request form; verify
  component tests cover navigation, neutral feedback, and request errors.
- [x] 2.2 Add an unauthenticated reset form with password requirements,
  matching confirmation, and success navigation; verify component tests cover
  validation, successful reset, and expired, used, or invalid links.
- [x] 2.3 Verify the recovery experience remains accessible on small and wide
  screens and retains the existing authentication layout.

## 3. Integration verification

- [x] 3.1 Exercise the full email-link flow, including recovery of an unverified
  account and revocation of another active session, using integration tests
  and the local email capture workflow.
- [x] 3.2 Run the applicable test, typecheck, lint, format, and build commands
  and resolve any failures introduced by the change.
