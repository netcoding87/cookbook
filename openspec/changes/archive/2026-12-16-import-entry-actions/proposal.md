# Proposal

## Why

The import entries above the new-recipe form are a sentence with two inline
links ("Rezept schon vorhanden? Aus Link importieren oder aus Foto
importieren"). On narrow displays the sentence wraps raggedly after the first
link, which looks unbalanced. On wide displays the single line works well.

## What Changes

- On narrow displays, place the question "Rezept schon vorhanden?" on its own
  line and the import links on the line below it.
- On wide displays, keep the current single line.
- Keep each import link together as a whole, so a line break with larger text
  only ever falls between the links, never within one.
- Keep the discreet inline links, their wording, the dialogs, and their
  behavior unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-import`: adds a requirement for the line layout of the import entries
  above the new-recipe form on narrow and wide displays.

## Impact

- `src/components/recipes/RecipeImport.tsx` (import entry markup) and its
  co-located tests.
- No API, data, or dependency changes.
