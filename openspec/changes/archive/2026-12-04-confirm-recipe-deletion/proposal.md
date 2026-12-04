# Proposal

## Why

Recipes are currently deleted immediately when a user clicks the delete
button, leaving no opportunity to catch an accidental selection. A confirmation
step will help prevent unintended permanent deletion.

## What Changes

- Ask the user to confirm before deleting a recipe, identifying the selected
  recipe by name.
- Leave the recipe unchanged when the user cancels.
- Keep deletion errors visible if the confirmed deletion fails.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Require confirmation before permanently deleting a
  recipe.

## Impact

- Recipe list interaction and its focused tests.
- No API or persistence changes are required; confirmed deletions use the
  existing deletion flow.
