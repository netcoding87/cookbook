# Proposal

## Why

The recipe reading view currently shows three separate action buttons
("Drucken / PDF", "Bearbeiten", "Löschen") next to the back action. This crowds
the toolbar on wide screens and produces a long stack of full-width buttons on
narrow screens. Grouping the actions behind one split menu button keeps editing
one click away while moving the less frequent actions out of sight.

## What Changes

- Replace the separate print, edit, and delete buttons in the reading view with
  one split menu button: "Bearbeiten" is the primary part, and an attached menu
  trigger opens a menu with "Drucken / PDF" and "Löschen".
- Use the same split menu button on narrow screens, so the actions below the
  recipe are reduced to two controls: the back action and the split menu button.
- On narrow screens, move the horizontal separator from between the back action
  and the edit action to above the back action, so the sharing controls are
  framed by a separator above and below.
- Keep existing behavior: deletion still asks for confirmation, print still opens
  the browser print dialog, and editing and deletion stay unavailable during a
  synchronization failure while printing remains available.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: the "Read a recipe" requirement changes how the reading
  view groups its actions (split menu button with edit as primary action, print
  and delete in its menu) and where the narrow-screen separator appears.

## Impact

- `src/components/recipes/RecipeViewPage.tsx`: action layout, split menu
  button, delete dialog opened from a menu item, separator placement.
- `src/components/recipes/RecipesPage.test.tsx`: update reading-view tests
  that address print, edit, delete, and the separator directly.
- `README.md`: printing instructions mention opening the actions menu.
- No API, data, dependency, or print-stylesheet changes; Chakra UI v3 `Group`,
  `Menu`, and `IconButton` and the existing `react-icons` package are already
  available.
