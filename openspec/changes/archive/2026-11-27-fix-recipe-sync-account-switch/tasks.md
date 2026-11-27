# Tasks

## 1. Reproduce the transition

- [x] 1.1 Reproduce the same-browser account switch with isolated accounts and
  record which handles, response headers, cache hits, and errors cause the
  failure; verify the reproduction does not depend on real user data.
- [x] 1.2 Exercise sign-out, sign-in after sign-out, rapid switching, and focus
  restoration across two tabs; document which transitions Better Auth already
  propagates and cover any identified gaps with regression tests.

## 2. Isolate synchronization state

- [x] 2.1 Bind the recipe collection and synchronization errors to the active
  authenticated session; verify immediate cleanup on sign-out, account change,
  and session invalidation, including sign-out and sign-in as the same user.
- [x] 2.2 Prevent late responses, stream events, and mutation completions from a
  previous session affecting the current session; verify with controlled
  delayed operations during account switches.
- [x] 2.3 Integrate cross-tab session changes and fail closed during unresolved
  or failed revalidation; verify two-tab changes and offline/error handling.
- [x] 2.4 Reset session-specific synchronization errors on a new session and
  confirmed recovery; test genuine failures and Electric's normal 409 refetch.

## 3. Protect authenticated proxy responses

- [x] 3.1 Apply no-store response caching policy at the authenticated Electric
  proxy, including error responses, and test that protocol headers, allowed
  query parameters, and server-side user filtering remain intact.
- [x] 3.2 Verify that stale client-side shape state cannot cause cross-account
  retry loops or data reuse; add a focused regression test and use supported
  Electric mechanisms where necessary.

## 4. End-to-end verification

- [x] 4.1 Verify immediate A-to-B and B-to-A recipe isolation and CRUD in the
  same browser, including an empty recipe list and two-tab transitions.
- [x] 4.2 Verify effective cache headers through the available proxy chain and
  check behavior with previously cached responses and older open tabs; document
  any deployment or rollout steps required.
- [x] 4.3 Run the targeted tests and applicable project typecheck, lint, and
  build checks; record any remaining limitations.
