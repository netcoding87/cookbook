# Design

## Context

The root route supplies the generic title. The shared route disables
server-side rendering and its page fetches the recipe after mounting, so the
initial HTML has no recipe-specific metadata. The server entry already applies
no-store, no-referrer, and noindex headers to share responses. See
`proposal.md` for the motivation and the recipe-sharing delta for behavior.

## Goals / Non-Goals

**Goals:**

- Make metadata available to clients that do not execute JavaScript while
  retaining the current shared-page loading, unavailable, and error behavior.
- Keep authorization, revocation, and response protections consistent between
  page metadata and the existing shared recipe API.

**Non-Goals:**

- Change sharing permissions, add preview images, or control third-party
  preview caching.
- Change metadata for private recipe pages.

## Decisions

### Resolve metadata on the server

Use TanStack Start's server-capable route loading and head APIs to produce the
document title and Open Graph title from a validated, enabled share token before
the initial HTML is returned. Load only the recipe name needed for metadata;
reuse or extract the existing share-validation and enabled-share lookup logic
instead of introducing a separate access policy. Keep database access
server-only. Use the framework's escaping for the title and meta attribute.

The implementation must verify the chosen route SSR mode actually emits head
metadata in the initial response and preserves the existing client-side recipe
view, including its retry and theme behavior. A client-only title update is
insufficient for preview clients; custom HTML rewriting would duplicate
framework functionality and complicate escaping.

### Treat unavailable links and failures separately

For invalid, disabled, or deleted shares, render generic metadata without
revealing a previous name. For lookup errors, report the failure through the
existing error presentation rather than treating it as an unavailable link.
Ensure navigation between shares and away from them cannot leave an old recipe
name in the browser title. Avoid placing the token in metadata or logs.

### Preserve response protections

Keep the existing server-level shared response headers on initial HTML,
including error responses. Do not add a preview image, token-bearing metadata,
or additional caching. Third-party preview services receive the shared URL and
may retain their own previews even after a share is disabled.

## Risks / Trade-offs

- Server lookup adds latency and database dependency to the initial share
  response. Use a minimal lookup and surface failures explicitly.
- Server rendering changes can affect hydration or client-side navigation.
  Verify actual HTML responses and browser behavior, including retries and
  transitions between shares.
- External clients can ignore metadata or retain previews despite response
  headers. Do not promise preview display or revocation of already cached
  third-party previews.

## Migration Plan

Deploy the application normally; no schema or data migration is needed. Roll
back the application image if necessary. Existing share links remain unchanged.
