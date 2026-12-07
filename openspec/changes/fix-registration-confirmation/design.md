# Design

## Context

`AuthPage` owns the verification notice state. `AuthenticatedApp` replaces
that page with a loading or error view while checking the session, which
unmounts the page. A successful sign-up triggers a Better Auth session refresh,
so the notice is reset immediately. The same loss occurs on visibility-driven
revalidation.

## Goals / Non-Goals

**Goals:**

- Preserve the unauthenticated flow state across transient session checks.
- Keep existing session verification and private-content protections intact.

**Non-Goals:**

- Change email verification, account creation, or sign-in policy.
- Persist authentication form state across reloads or devices.

## Decisions

Keep the authentication page mounted across transient session revalidation
after it has been shown, while continuing to present the existing loading or
error state during the check. Replace it when a verified session is available.
This keeps the state with the page that owns it without duplicating
verification state in the session wrapper.

Lifting only the notice state into `AuthenticatedApp` was considered, but
would require transferring related state and actions between components and
would leave other unauthenticated flow state vulnerable to the same unmount.
Suppressing session checks was rejected because it weakens existing session
handling.

Keep the existing explicit return-to-sign-in action and resend flow. Make the
post-registration notice clearly describe the email and activation step.

## Risks / Trade-offs

- [Authentication controls remain mounted during a check] -> Hide and make
  them non-interactive during loading or error states, matching existing
  presentation and accessibility behavior.
- [Retaining UI state could expose private content] -> Preserve the existing
  verified-session checks and test that private content remains unavailable
  during unverified and unresolved sessions.
- [Mocked tests miss the actual transition] -> Simulate the session hook's
  pending/refetching transitions after successful registration and also cover
  visibility-driven revalidation.
