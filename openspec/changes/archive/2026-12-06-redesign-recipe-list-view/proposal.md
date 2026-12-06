# Proposal

## Why

The recipe tile view now presents metadata more clearly, while the list view
still uses its older, label-heavy presentation. Aligning the list metadata with
the tile design will make both views feel consistent without losing the list's
compact row layout.

## What Changes

- Align list-view metadata with tile-view styling while keeping each title on
  one line with truncation.
- Show rating at the right of the title row and difficulty at the right of the
  category row; allow either row to wrap on narrow screens.
- Place the edit and delete actions below the metadata with added spacing,
  side by side.
- Preserve the list's responsive layout and image placement; omit unset
  ratings and difficulty values.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Define the updated list-view metadata presentation.

## Impact

- `RecipesPage` list-view rendering and its focused component tests.
- The recipe-management specification.
