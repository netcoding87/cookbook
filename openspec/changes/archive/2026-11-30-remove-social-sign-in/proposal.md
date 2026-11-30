# Proposal

## Why

Social sign-in requires external provider configuration and potentially paid
developer accounts. Email and password authentication avoids those dependencies
and is sufficient for the intended application.

## What Changes

- **BREAKING** Remove Google, Microsoft, and Apple sign-in, registration, and
  account linking from the interface and server.
- Keep email/password registration, email verification, sign-in, password
  changes, sessions, and account deletion working as before.
- Remove social provider credentials and callback setup from production Compose,
  environment examples, tests, and deployment documentation.
- Do not migrate social-only accounts: the owner confirmed there are no relevant
  existing social accounts. Password recovery is a separate, out-of-scope change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: Restrict registration and authentication to email and password;
  remove social sign-in and linking requirements.
- `application-deployment`: Remove the production requirement for OAuth
  credentials while retaining authentication secrets and email delivery.

## Impact

The Better Auth configuration and endpoints, authentication UI, related tests,
Compose configuration, environment examples, and README are affected. Existing
email/password accounts and the Better Auth database schema remain in place.
