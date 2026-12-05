# Proposal

## Why

The recipe overview currently shows recipe names in a plain list, which makes
it harder to scan a growing collection and find recipes by their details. A
visual, filterable overview will make saved recipes easier to recognize and
browse.

## What Changes

- Add switchable list and tile views, with the tile view selected by default.
- Show each recipe's image, title, category, rating, and difficulty in both
  views, using a neutral placeholder when no image is saved.
- Add session-local category, difficulty, minimum-rating, and tag filters.
  Active filters across fields are combined, category filters include child
  categories, and all selected tags must match.
- Remove the introductory text "Deine Rezepte an einem Ort."

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Expand the recipe overview with display and filtering
  behavior.

## Impact

- `src/components/recipes/RecipesPage.tsx` and its focused tests.
- Existing recipe fields and image endpoint; no data model or API changes are
  expected.
