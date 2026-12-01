# Design

## Context

Better Auth already provides email/password authentication and a reset flow,
while the application supplies SMTP delivery, a shared password policy, and
an authentication page. The reset-password hook already applies the shared
server-side policy. See the proposal and `user-auth` delta for scope and
observable requirements.

## Goals / Non-Goals

**Goals:**

- Reuse existing authentication and email infrastructure rather than implement
  a separate token system.
- Keep account enumeration, link exposure, and session invalidation in scope.

**Non-Goals:**

- Change the signed-in password change flow or the separate email verification
  process.
- Add another recovery channel or an administrative recovery process.

## Decisions

### Use Better Auth recovery and existing SMTP

Configure Better Auth's reset email callback, one-hour token lifetime, and
session revocation on reset. Use `sendAuthEmail` for delivery and the existing
verification storage and reset endpoints. Better Auth consumes the used token;
other issued links retain their individual expiration, as agreed. Existing
server-side password validation must apply to the reset endpoint.

An application-owned token table and endpoint were considered but would
duplicate established library functionality.

### Provide an unauthenticated recovery experience

Add a recovery entry point to sign-in and a reset form reachable directly from
the emailed link, including when there is no session. Use the existing
responsive authentication layout, password input and requirements display.
The form checks matching nonempty confirmation and explains success, invalid
or expired links, and recoverable errors. On success, direct the user to
sign-in rather than creating a new session. Keep email verification separate
for unverified accounts.

### Do not reveal account existence through delivery failures

Known and unknown email addresses receive the same request response. Since
Better Auth calls the delivery callback only for existing accounts, allowing a
delivery exception to propagate would reveal account existence. Catch and log
delivery failures inside that callback without logging addresses, reset links,
tokens, or potentially sensitive transport error details; return the same
neutral response. Surface unrelated request failures without claiming an email
was sent, and document that SMTP acceptance does not guarantee delivery.

### Protect the recovery link and limit abuse

Use the library's origin validation for redirects, restrict the application's
recovery destination to its own route, prevent caching of recovery responses,
and avoid leaking tokens through logs, third-party resources, or referrers.
Use Better Auth's existing rate limiting for the reset endpoints and verify its
production configuration rather than inventing a separate limiter.

## Risks / Trade-offs

- Multiple issued links remain usable until individually consumed or expired;
  this is the selected behavior and makes the one-hour lifetime important.
- Neutral responses cannot tell a user that SMTP delivery failed for a
  particular account. Operators need sanitized failure logs and users need
  guidance to retry or seek help.
- A link is a bearer credential until used or expired. Limit exposure in
  browser history, referrers, caches, and infrastructure logs.
- Session revocation must be verified against all existing sessions, including
  other devices; stale clients must not retain access to protected data.

## Migration Plan

Deploy the configured flow with the existing SMTP and authentication database.
No new dependency or schema migration is expected; verify this against the
installed Better Auth version during implementation. Roll back the application
deployment if necessary; existing passwords and sessions remain governed by
the deployed authentication configuration.
