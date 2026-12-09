# Proposal

## Why

Users can currently sort recipes only by title and rating, which makes the list
less useful when they want to browse or compare recipes by category or
difficulty. Adding both fields provides consistent sorting across the metadata
already shown in recipe tiles without changing recipe data or persistence.

## What Changes

- Add ascending and descending category sorting by the displayed category name.
- Add ascending and descending difficulty sorting in the order Easy, Medium,
  Hard.
- Keep recipes without a category or difficulty after recipes with a value in
  either sort direction.
- Preserve title ascending as the default sort and use title ascending as the
  tie-breaker for equal category or difficulty values.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Extend recipe-list sorting to category and difficulty.

## Impact

- `src/components/recipes/RecipesPage.tsx` and its focused tests.
- `openspec/specs/recipe-management/spec.md`.
- No recipe schema, API, synchronization, or dependency changes are expected.
