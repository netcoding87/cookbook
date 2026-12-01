# Proposal

## Why

Users who forget their password currently have no way to regain access to their
account. Email-based recovery allows them to set a new password without an
existing session.

## What Changes

- Add a password recovery flow accessible from the sign-in screen that sends a
  time-limited, single-use reset link to the account email address.
- Let users set a password that meets the existing password policy and revoke
  all existing sessions after a successful reset.
- Preserve the separate email verification requirement for unverified accounts
  and the existing signed-in password change behavior.
- Give neutral responses for known and unknown accounts and provide actionable
  feedback for invalid links and operational failures without disclosing whether
  an account exists.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: Add email-based forgotten-password recovery and its security and
  user experience requirements.

## Impact

- Authentication configuration and endpoints, authentication pages and
  associated tests.
- Existing SMTP delivery and Better Auth password-reset functionality.
- Operator documentation for the recovery flow and email delivery.
