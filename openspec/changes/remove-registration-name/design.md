# Design

## Context

The installed Better Auth email sign-up endpoint and user model require a
`name` string. The application stores it in a non-null column and uses it for
the avatar fallback. Better Auth also accepts user-name updates directly, so
removing the form input alone would not prevent separate names from being
stored.

## Goals / Non-Goals

**Goals:**

- Maintain the authentication library's model while eliminating separate
  personal names from account data and the registration experience.
- Preserve existing accounts and verification, sign-in, and avatar behavior.

**Non-Goals:**

- Replace Better Auth or remove its required database column.
- Introduce email-address editing or change the existing provider-image
  fallback.

## Decisions

Keep the required authentication `name` field and set it to the account email
address. The registration form submits the email as that field for
compatibility, while server-side enforcement ensures that direct registration
and user-update requests cannot persist a different name. Use Better Auth's
existing hooks or supported controls rather than a replacement authentication
endpoint. Cover direct API calls as well as the UI. The email in the stored
name must match the canonical stored account email, including normalization.

Keeping an empty placeholder was considered, but duplicating the email was
chosen for compatibility and avoids asking for a personal name. Any future
email-change feature must keep the internal field synchronized.

Generate and commit a Drizzle-managed data migration that replaces every
existing user name with that user's email, without modifying other columns.
Do not hand-edit generated migration metadata. The update is intentional and
irreversible without a backup of the original values.

Use the first character of the session email for the avatar fallback in both
header and settings. Keep the existing custom-image and provider-image
precedence. Do not display the full address in the avatar or use the stored
name to determine the fallback.

## Risks / Trade-offs

- [The email is stored twice] -> Treat the email as authoritative and enforce
  equality on account creation and name updates; future email changes must
  maintain the invariant.
- [Existing names are overwritten] -> Document the irreversible data change
  and backup requirement before deployment; test that unrelated user data
  remains unchanged.
- [Direct Better Auth calls bypass the registration UI] -> Exercise direct
  sign-up and user-update requests in integration tests.
- [Migration and application versions may overlap during deployment] ->
  Coordinate rollout so older instances cannot reintroduce separate names
  after the migration, and verify the invariant after deployment.

## Migration Plan

1. Back up the database before applying the generated data migration.
2. Deploy the application and migration with a rollout that avoids older
   instances writing separate names after the migration.
3. Verify that existing accounts can sign in, retain their data, and show the
   email-based avatar fallback.
4. If rolling back the application, restore names from a backup only if their
   recovery is required; rolling back code alone cannot restore overwritten
   values.
