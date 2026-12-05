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
  Categories, difficulties, and tags support multiple selections; the minimum
  rating is a single choice. Active filters across fields are combined,
  category filters include child categories, and all selected tags must match.
- Add ascending and descending sorting by title and rating, plus an expandable filter panel with active
  filter count and a clear-all action shown only when filters are active. Use a
  radio menu for sorting, and place accessible tile/list icon buttons beside it.
  Use an icon placeholder for recipes without an image. Newest sorting is not
  available because recipes do not currently expose a creation timestamp.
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
