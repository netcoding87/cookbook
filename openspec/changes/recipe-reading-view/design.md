# Design

## Context

The dashboard uses a session-scoped recipe collection. The editor loads a
fresh owned recipe through that scope and currently returns to the dashboard
after saving or cancelling. Preparation HTML is sanitized on the server when
saved, and original images are served separately from synchronized recipes.
See the proposal and specification for the desired behavior.

## Goals / Non-Goals

**Goals:**

- Reuse existing authenticated data and mutation paths.
- Support direct navigation and keyboard-accessible tile links.
- Preserve error handling, ownership boundaries, and synchronization.

**Non-Goals:**

- Change the recipe schema, image storage, or authentication model.
- Reproduce the legacy application's visual design or add dependencies.
- Add recipe printing, which will be addressed in a separate change.

## Decisions

### Dedicated ID-based route

Add a signed-in `/:id` reading route and link the whole tile to it. IDs
distinguish recipes with identical names and remain stable when titles change.
Keeping viewing inside the edit form or routing by title would not provide
the desired reading experience and could conflate duplicate titles.

### Reuse session-scoped recipe access

Load the selected recipe through the existing verified-session scope, with
explicit loading and failure states. Keep the view consistent with subsequent
collection updates and handle an externally deleted recipe without exposing
data from another session. Use the existing authenticated image endpoint,
including the revision when displaying a saved image. Do not fetch originals
through the Electric shape. A separate public endpoint or independently
managed cache would duplicate access control and synchronization logic.

Render the saved, server-sanitized preparation as formatted content, preserving
lists and supported formatting. Treat the preparation as untrusted at the
rendering boundary and ensure existing sanitization guarantees cover every
path to the view. Display optional values only when present and resolve
category and unit names through the existing option lists.

### Move existing actions

Move the existing confirmation-based delete action to the reading view and
retain its safe initial focus and persistence error handling. Navigate to the
dashboard only after deletion succeeds. Route edits back to the same recipe
after save or confirmed cancellation; creation keeps its existing dashboard
return. Keep the unsaved-changes guard and make save feedback visible at the
new destination.

## Risks / Trade-offs

- **Stale or deleted recipes** -> Coordinate the initial owned-recipe load and
  live collection updates; show a recoverable unavailable state instead of
  silently displaying stale data.
- **Session changes during loading** -> Use the existing scope's cancellation
  and verified-session boundary so old responses cannot populate a new session.
- **Unsafe formatted content** -> Preserve server sanitization and test
  rendered markup, including previously stored content.
