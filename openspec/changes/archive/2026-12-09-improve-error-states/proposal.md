# Proposal

## Why

Page and section failures are mostly presented as plain text, while unexpected
errors and unknown routes use framework defaults. Users need consistent,
actionable feedback without losing access to already loaded recipes unnecessarily.

## What Changes

- Present page and section failures with illustrations, headings, descriptions,
  and contextual recovery actions, following the established empty-state style.
- Use a small set of illustration categories for connection problems, unavailable
  content, and unexpected errors. Keep form and action errors in context, and
  use compact local fallbacks for image loading failures.
- Provide accessible error announcements, targeted retries where possible, and
  appropriate fallbacks for route and application-shell rendering errors.
- Keep previously synchronized recipes readable during a synchronization error
  while the session remains verified. Disable recipe and sharing changes until
  synchronization recovers, without losing an open draft or preventing local
  editing of it.
- Preserve the existing verified-session privacy boundary and unavailable shared
  recipe behavior.

## Capabilities

### New Capabilities

- `error-presentation`: Consistent, accessible application error and recovery
  experiences for pages, sections, and local image failures.

### Modified Capabilities

- `recipe-management`: Allow read-only access to already synchronized recipes
  during synchronization failures while protecting drafts and preventing changes.

## Impact

- Router and application-shell fallbacks, recipe and authentication views,
  About and settings sections, image fallbacks, and illustration assets.
- Recipe synchronization state, recipe mutation and sharing controls, and
  focused tests for failure, recovery, accessibility, and session isolation.
- No planned changes to authentication, data ownership, sharing access rules, or
  persistent recipe storage.
