# Proposal

## Why

The application currently does not protect recipes from access by other users.
Authentication alone is not sufficient: the server API and ElectricSQL
synchronization must consistently enforce the user's identity as well.

## What Changes

- Better Auth enables email-and-password registration and sign-in with
  mandatory email verification, as well as sign-in with Google, Microsoft, and
  Apple.
- Social accounts with the same verified email address are linked to the
  existing user account.
- Users can delete their own accounts; authentication data and all associated
  recipes are permanently removed.
- Recipe access and synchronization are restricted to the signed-in user.
  Existing recipes without an associated account are discarded during
  migration.
- Operating requirements are updated for authentication and its required
  secrets and configuration.

## Capabilities

### New Capabilities

- `user-auth`: Registration, sign-in, sessions, social login, and user-initiated
  account deletion.

### Modified Capabilities

- `recipe-management`: Recipes belong to a user and are visible and editable
  only by that user.
- `application-deployment`: The application uses authentication instead of the
  previous unauthenticated access model.

## Impact

- Affected areas include TanStack Start routes and the recipe UI, the
  Drizzle/PostgreSQL schema, the recipe API, and the ElectricSQL shape proxy.
- Better Auth is integrated with the existing PostgreSQL/Drizzle stack.
- OAuth credentials and email delivery must be configured at runtime; secrets
  must not be committed to the repository.
- Existing recipes without a user association are deleted by the schema
  migration.
