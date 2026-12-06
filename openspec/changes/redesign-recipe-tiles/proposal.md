# Proposal

## Why

The recipe tile view currently presents image and recipe details with repeated
field labels and places its actions beside the content. Redesigning each tile
will make recipes easier to scan while giving the image and key metadata a
clearer visual hierarchy.

## What Changes

- Show a recipe's rating at the bottom-right of its image in tile view.
- Show difficulty as an outline badge beside the title, keeping the title on
  one line and truncating it when necessary.
- Show the category below the title in lighter-weight text, without metadata
  labels.
- Place the edit and delete buttons below the tile content, side by side at
  equal widths.
- Keep tile metadata absent when an optional rating or difficulty is unset.
- Leave the list view unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Define the presentation of recipe details and actions
  in tile view.

## Impact

- `src/components/recipes/RecipesPage.tsx` and its focused tests.
- The `recipe-management` specification. No API, persistence, or dependency
  changes are expected.
