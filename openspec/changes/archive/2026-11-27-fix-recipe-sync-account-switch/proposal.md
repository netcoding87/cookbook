# Proposal

## Why

Switching accounts in the same browser can leave recipe synchronization using
the previous account's state, causing repeated failed requests and a prolonged
error. Account transitions must preserve recipe isolation and restore the
current user's data without waiting for stale state to expire.

## What Changes

- Isolate recipe synchronization and its errors across authentication changes,
  including sign-out and account switches in another tab.
- Prevent cached authenticated recipe responses and late work from a previous
  session from exposing or contaminating the current user's data.
- Preserve normal Electric recovery and verify the actual cause of repeated
  responses before choosing a targeted fix.
- Add regression tests for account transitions, cache behavior, and recovery.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Define recipe isolation, synchronization, and error
  behavior across session and account changes.

## Impact

- Recipe collection lifecycle, authentication/session integration, and the
  authenticated Electric proxy.
- Recipe, authentication, and proxy regression tests.
- No intended changes to account management or recipe CRUD semantics.
