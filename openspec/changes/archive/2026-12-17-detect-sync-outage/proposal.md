# Proposal

## Why

When ElectricSQL is unreachable, the app does not notice it. The ElectricSQL
client retries network errors and 5xx responses silently and indefinitely, and
it calls `onError` only for non-retryable 4xx responses. As a result, the
overview shows no stale warning and creating, editing, deleting and sharing
stay enabled. A save that reaches the database then fails after a few seconds
with the raw message "Timeout waiting for txId: …", although the recipe was
saved. The end-to-end journey J6 (`e2e/synchronization.spec.ts`) found this
defect while the test strategy was being rebuilt; it is currently
`test.fixme`.

## What Changes

- Treat an unreachable synchronization stream as a synchronization failure:
  - A shape request that fails with a network error, or that the proxy
    answers with a 5xx status, marks the session's synchronization as failed.
  - Requests cancelled by the scope itself do not count.
  - The next successful, up-to-date response clears the failure, as today.
  - The existing stale warning and the blocking of changes then apply
    unchanged, both at the controls and at the mutation entry points.
- Report a save whose stream confirmation times out by its actual outcome:
  - Today the confirmation is missing because ElectricSQL is down even though
    the server already stored the change.
  - Instead of the raw txid timeout, the form reports that the recipe was
    saved and appears once synchronization works again.
  - The form closes like after a successful save, so the change cannot be
    submitted twice.
  - Deletion is reported the same way.
- Enable the end-to-end journey J6, and extend it with a save that is still
  running when ElectricSQL stops.
- Add unit tests for the outage detection in the recipe scope and for the
  delayed-confirmation message in the form and the reading view.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`:
  - "Read synchronized recipes during synchronization failures" specifies
    that an unreachable synchronization service counts as a failure.
  - "Prevent recipe changes during synchronization failures" specifies how a
    submitted change is reported when the server confirmed it but
    synchronization did not.

## Impact

- `src/db/collections.ts`:
  - The `fetchClient` wrapper reports transient stream failures.
  - The scope maps a txid timeout to a dedicated, user-facing outcome.
- `src/components/recipes/RecipeForm.tsx` and `RecipeViewPage.tsx`: handle
  the delayed confirmation as a completed change with a notice.
- `e2e/synchronization.spec.ts`: from `test.fixme` to an active journey.
- No API, schema or dependency changes. The ElectricSQL client keeps
  retrying. Only its maximum retry delay is capped at 10 s, so recovery is
  noticed sooner.
