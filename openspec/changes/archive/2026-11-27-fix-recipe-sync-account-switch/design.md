# Design

## Context

See the proposal for motivation. The recipe collection and synchronization
error are module-global. The collection is not explicitly cleaned up when the
authenticated page unmounts, and TanStack DB defaults to a five-minute
inactive-collection GC period. The Electric proxy derives its filter from the
server session but forwards upstream cache headers. Repeated 409 responses and
browser cache hits were observed.

An isolated two-account browser reproduction confirmed that the proxy forwards
`public, max-age=604800, s-maxage=3600, stale-while-revalidate=2629746` for
an initial shape response and `public, max-age=60, stale-while-revalidate=300`
for a subsequent chunk. After switching accounts, the browser served a cached
chunk containing the previous account's test recipe with zero transfer size.
Electric also reported an expired handle, repeated stale responses, cache-buster
retries, and fast-loop recovery. One initial A-to-B switch recovered quickly,
so the duration of the original user's failure was not reproduced.

The Electric client normally handles a 409 by resetting and refetching. It also
keeps shape-related state keyed by the client-visible URL, which does not
currently identify the account. Better Auth provides cross-tab session update
signals and focus-based revalidation; its existing behavior must be tested for
the transitions covered here.

With two isolated browser tabs, Better Auth propagated sign-out, but the
second tab remained on the sign-in screen after the first tab signed into a
different account until its visibility was revalidated. Better Auth broadcasts
sign-out, but does not broadcast email sign-in in the installed version.

## Goals / Non-Goals

**Goals:**

- Bind recipe state and synchronization lifetime to the verified session and
  isolate delayed work from obsolete sessions.
- Preserve Electric's normal refetch behavior while diagnosing the observed
  retry loop and ensuring authenticated responses are not reused by caches.
- Use existing library mechanisms for session changes and synchronization
  cleanup where they satisfy the requirements.

**Non-Goals:**

- Change recipe ownership, authentication providers, or recipe CRUD semantics.
- Disable Electric caching inside the upstream service.

## Decisions

### Scope collection state to a session

Create and dispose recipe synchronization state with the authenticated session
instead of retaining a module-global collection or global error. On sign-out,
session invalidation, or a switch to another account, stop the old stream and
detach its data and errors before presenting the new session's data. Do not rely
on the collection's inactivity timer. Guard asynchronous stream events and
mutation completions so obsolete work cannot affect a new session. Keep server
authorization based exclusively on the verified session, never on a client key.

A reload or waiting for GC would hide the issue rather than enforce isolation.
Identity-only state reuse across sign-out and sign-in is also insufficient
because old in-flight work can outlive a session even for the same account.
Current clients send the non-secret session ID as an expected-session
precondition on recipe operations; the server rejects a mismatch with the
verified cookie session. Requests from older clients without the precondition
remain compatible, so all old tabs must be reloaded after deployment.

### Handle transitions across tabs

Use Better Auth's session notifications and revalidation when they cover the
transition. Verify sign-out, sign-in following sign-out, rapid switching, and
focus restoration; supplement the existing mechanism only if a reproducible
gap remains. While a session change is being resolved, do not show or mutate
data under an unverified stale identity. A tab that is offline or cannot
revalidate must not silently treat an old session as current.

### Protect the proxy response

Set an explicit `Cache-Control: no-store` policy on authenticated recipe proxy
responses, including errors, so a browser or compliant shared cache cannot
reuse another session's response. Preserve the Electric protocol headers and
query parameters needed for normal synchronization and 409 recovery. Verify
the actual response headers through the deployed proxy chain; apply any
deployment-specific cache controls only where needed.

Changing the upstream user filter alone cannot protect a response served
directly from a browser or intermediary cache. Disabling storage at the
authenticated boundary is simpler and safer than relying on cookie-based
cache partitioning.

### Verify the failure and recovery

Reproduce the sequence with isolated test accounts and inspect response headers,
handles, and cache behavior without recording sensitive data. Test Electric's
ordinary 409 refetch separately from a terminal synchronization error. Scope
error state to the active session and clear it on confirmed recovery; avoid
suppressing real failures or treating a retry as success. If Electric's
client-side shape key contributes to stale handle reuse, partition or reset it
using an appropriate supported mechanism without exposing session credentials.

## Risks / Trade-offs

- **Additional network requests** → `no-store` trades browser/intermediary cache
  reuse for correct isolation; preserve upstream Electric optimizations.
- **Late requests and mutations** → cancellation alone can race with completion;
  enforce session ownership when applying their results.
- **Cross-tab notification gaps or offline tabs** → test actual Better Auth
  behavior and fail closed while session identity is uncertain.
- **Confusing expected 409s with failures** → retain and test the library's
  refetch protocol and surface only genuine unrecovered errors.

## Migration Plan

No schema or data migration is expected. Deploy client lifecycle and proxy
cache protection together; roll back both together if necessary. Existing
already-cached responses and tabs running old client code require explicit
verification during rollout, since a new response policy cannot retroactively
remove entries stored by an older deployment.
