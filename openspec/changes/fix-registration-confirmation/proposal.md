# Proposal

## Why

After registration, a session refresh briefly replaces the verification notice
with a loading screen and resets the authentication page to sign-in. Users miss
the instruction to verify their email before signing in.

## What Changes

- Keep the post-registration verification notice available through session
  refreshes until the user chooses to return to sign-in.
- Explain that the user should check their email and activate their account
  using the verification link, and retain the existing resend option.
- Cover the session-refresh transition and existing verification safeguards
  with focused tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: Require a persistent post-registration verification notice
  and an explicit return to sign-in.

## Impact

- Authentication page and session-loading presentation.
- Authentication UI tests and the `user-auth` specification.
- No changes to the authentication provider, mail delivery, or account
  verification policy are intended.
