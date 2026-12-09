# Proposal

## Why

The expanded filter panel occupies substantial space on the recipe overview and
applies every selection immediately. A drawer keeps the overview uncluttered
and lets users make several filter changes before applying them together.

## What Changes

- Replace the expandable filter panel with a right-side drawer, full-screen on
  narrow displays, with vertically arranged filter groups.
- Apply filter changes only when the user confirms them; discard unconfirmed
  changes when the drawer is dismissed.
- Keep cancel and apply actions visible while scrolling, and allow long category
  and tag lists to expand on demand.
- Preserve the existing filtering rules and the immediate reset action in the
  no-results state.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Change the recipe filter presentation and confirmation
  flow while preserving existing filter semantics.

## Impact

- Recipe overview UI, local filter state, and focused UI tests.
- No data, API, synchronization, or dependency changes are expected.
