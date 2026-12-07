# Proposal

## Why

Recipes currently have to be opened in an editing form to read their full
contents. A dedicated reading view restores the convenient viewing experience
of the legacy application.

## What Changes

- Open a recipe's reading view from its entire dashboard tile.
- Display all saved recipe details.
- Move edit and delete actions from dashboard tiles to the reading view.
- Return to the reading view after saving or cancelling an edit.
- Provide a dashboard return action, star rating, and difficulty badge in the
  reading view.

Printing is out of scope and will be addressed in a separate change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Add a recipe reading view and update recipe
  actions and navigation.

## Impact

- Signed-in recipe routes, dashboard tiles, recipe presentation, editing and
  deletion flows, and their tests.
- Existing recipe ownership, synchronization, image access, and preparation
  sanitization must remain intact.
