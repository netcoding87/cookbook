# Design

## Context

See the proposal for motivation and the spec deltas for the required behavior.
The recipe overview already distinguishes empty collections, empty filtered
results, loading, and synchronization errors. The shared-recipe page currently
stores both HTTP 404 responses and other failures as error text.

## Goals / Non-Goals

**Goals:**

- Keep the three empty states visually consistent, responsive, and accessible.
- Preserve existing navigation, filtering, and sharing security behavior.

**Non-Goals:**

- Redesign loading or operational error messages.
- Change sharing APIs, synchronization, or the private unavailable-recipe view.

## Decisions

### Compose the existing Chakra empty state

Use Chakra UI's existing `EmptyState` components, with a small shared
presentation component if useful for the three views. Display a large,
responsive illustration above the heading, description, and optional action.
Treat illustrations as decorative because the text communicates the state.
This keeps presentation consistent without introducing a new UI framework.
Separate bespoke layouts would make the three views more likely to diverge.

### Bundle themed illustrations locally

Choose suitable unDraw illustrations for cooking, no matching results, and an
unavailable shared recipe. Customize their accent to the existing terracotta
palette and bundle the SVG files with the application, rather than loading them
from a third-party host. Confirm the selected assets' license and assess their
appearance against both theme backgrounds. Exact illustrations can be selected
at implementation time from the discussed candidates.

### Reuse existing actions and distinguish unavailable links

The empty collection action uses the existing recipe creation route and its
feedback behavior. Both filter-reset controls share the existing reset logic so
that all four filter groups are cleared consistently.

Represent a 404 shared-recipe response separately from operational failures,
without relying on matching localized error text. Only the 404 result receives
the illustrated unavailable state; other failures keep their existing error
presentation. Existing no-store, referrer, and access protections remain
unchanged.

## Risks / Trade-offs

- Dark illustration details may have insufficient contrast in dark mode:
  use suitable artwork and have the user manually review dark mode after
  implementation.
- A decorative image must not duplicate or replace meaningful text: keep the
  heading and description accessible and use empty alternative text.
- Shared state presentation could obscure a real failure: cover 404 and
  non-404 responses separately in tests.
