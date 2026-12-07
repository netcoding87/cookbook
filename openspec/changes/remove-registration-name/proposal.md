# Proposal

## Why

Registration currently asks for a name that the application uses only for an
avatar fallback. Users should not need to provide or retain a separate name
when their email address already identifies their account.

## What Changes

- Remove the name input from registration and use the account email for the
  authentication library's required internal name field.
- Replace existing stored names with their respective account email addresses
  and prevent clients from storing a separate name through authentication APIs.
- Use the first character of the email address as the fallback when no avatar
  image is available.
- Preserve email verification, existing accounts, and avatar image behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: Registration no longer collects a separate name and existing
  stored names are replaced with account email addresses.
- `user-profile`: The avatar fallback uses the first character of the account
  email address instead of name initials.

## Impact

- Registration UI, Better Auth integration, and account data migration.
- Avatar display in signed-in navigation and profile settings.
- Authentication, migration, and avatar tests; the user authentication and
  profile specifications.
- Existing names are overwritten and cannot be recovered from the migrated
  database without a backup.
