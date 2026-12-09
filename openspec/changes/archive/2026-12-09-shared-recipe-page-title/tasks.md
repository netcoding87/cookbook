# Tasks

## 1. Server-side metadata

- [x] 1.1 Reuse or extract enabled-share validation and a server-only name
      lookup; verify enabled, invalid, disabled, deleted, renamed, and failing
      shares with focused tests.
- [x] 1.2 Provide the document and Open Graph titles through TanStack route
      loading and head APIs; verify actual initial HTML contains both titles
      without JavaScript and safely handles special characters in names.
- [x] 1.3 Preserve generic metadata for unavailable and failed lookups, the
      existing error distinction, and shared-response protections; verify
      no-store, no-referrer, noindex, and token-safe metadata and logs for
      successful and unsuccessful HTML responses.

## 2. Shared-page behavior

- [x] 2.1 Preserve recipe loading, retry, unavailable state, and theme behavior;
      verify focused shared-page tests and a browser check of the rendered page.
- [x] 2.2 Verify browser titles update when navigating between shared recipes
      and away from them, including unavailable and failed shares.
- [x] 2.3 Update directly affected architecture documentation if needed and
      verify it reflects the final rendering and privacy behavior.

## 3. Integration verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`,
      `npm run format`, and `npm run build`; resolve failures caused by this
      change and report any pre-existing blockers.
