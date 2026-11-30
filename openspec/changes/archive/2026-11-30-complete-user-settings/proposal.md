# Proposal

## Why

Signed-in users need a single place to manage their account before recipe
management expands. The current header exposes account actions and the user's
email instead of providing a compact account menu.

## What Changes

- Add a settings page for changing an existing Cookbook password, managing an
  avatar, displaying the account email, and requesting account deletion.
- Let users upload, crop, replace, and remove an avatar; fall back to their
  provider image and then their initials.
- Replace the signed-in header with Cookbook branding, the existing appearance
  selector, and an avatar menu containing settings and sign-out.
- Introduce a cooking pot vector icon for the header and browser favicon.
- Confirm account deletion in the settings dialog, clean up recipes, and send a notification email afterward.

## Capabilities

### New Capabilities

- `user-profile`: Avatar upload, cropping, persistence, removal, and fallback.
- `signed-in-navigation`: Signed-in header, account menu, settings access, and branding.

### Modified Capabilities

- `user-auth`: Change an existing password and access account deletion from settings.

## Impact

- Authenticated navigation, settings UI, Better Auth integration, and tests.
- PostgreSQL schema, generated migration, and authenticated avatar endpoints.
- `react-avatar-editor`, image validation, and local SVG branding assets.
- Deployment and backup documentation for persisted avatars.
