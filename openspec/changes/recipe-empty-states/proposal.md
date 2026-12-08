# Proposal

## Why

The recipe overview and unavailable share links currently show only plain text,
making empty states less helpful and visually inconsistent with the application.
Illustrated messages and contextual actions can help users understand what to do
next.

## What Changes

- Show a prominent, terracotta-accented illustration, heading, description, and
  recipe creation action when the user has no saved recipes.
- Show an illustrated no-results state with an action to clear active filters
  when recipes exist but none match the selected filters.
- Show an illustrated unavailable state without a button for invalid, disabled,
  or deleted shared-recipe links.
- Keep loading and actual failure messages outside the scope of this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Describe illustrated empty and filtered-out recipe
  states and their contextual actions.
- `recipe-sharing`: Describe the illustrated unavailable shared-recipe state.

## Impact

- Recipe overview and shared-recipe presentation, relevant component tests, and
  locally hosted illustration assets.
- No changes to recipe storage, synchronization, sharing APIs, or access rules.
