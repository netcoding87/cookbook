# Design

## Context

The authentication page offers three social providers, and Better Auth
configures them separately from email/password authentication. Production
Compose currently requires all provider credentials. The account table also
stores password credentials, and password settings check whether a password
exists.

## Goals / Non-Goals

**Goals:**

- Enforce email/password-only authentication on the server as well as in the
  interface, without changing existing email account behavior.
- Remove provider-specific production configuration and keep SMTP-based
  verification available.

**Non-Goals:**

- Migrate social-only accounts or add password recovery; the owner confirmed
  there are no relevant social-only accounts.
- Delete existing account data, alter the Better Auth schema, or add another
  identity provider.

## Decisions

1. Remove social provider configuration and linking support from Better Auth
   and remove the provider controls from the authentication page. Verify direct
   social sign-in, callback, and linking requests cannot authenticate or link
   accounts, including when obsolete provider environment variables are set.
   Merely hiding buttons or making credentials optional would leave unwanted
   provider flows enabled.
2. Keep the existing account schema and password-availability guard. The account
   table is also needed for email/password credentials, and retaining the guard
   avoids changing existing behavior for unexpected accounts without passwords.
   Do not run a destructive cleanup of provider rows.
3. Remove provider variables from Compose and the example environment, and
   remove callback setup from deployment instructions. Do not edit the
   operator's local `.env`, which may contain private credentials.

## Risks / Trade-offs

- [Unexpected social-only accounts cannot sign in] → Confirm the stated
  assumption before deploying; stop and plan a separate migration if necessary.
- [Existing sessions may remain valid until expiry or sign-out] → Do not claim
  existing sessions are automatically revoked; this change removes new social
  authentication rather than introducing a session migration.
- [Forgotten passwords can lock users out] → Password recovery is not currently
  exposed by the UI and is out of scope; consider a separate secure recovery
  change before onboarding users.
- [Verification depends on working SMTP] → Preserve configuration, delivery
  errors, and deployment guidance, and verify email delivery during rollout.

## Migration Plan

Deploy the updated Compose project with the existing database and authentication
secret, without requiring the six provider variables. Confirm email registration,
verification, sign-in, and protected recipe access; verify provider endpoints
cannot establish a session or link an account. Old provider variables can then
be removed from the deployment environment.

If rollback is needed, redeploy the previous version with its previous provider
credentials and callbacks. No database migration or destructive account cleanup
is planned.
