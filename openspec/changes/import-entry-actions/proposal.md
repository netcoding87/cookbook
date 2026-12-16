# Proposal

## Why

The import entries above the new-recipe form are a sentence with two inline
links ("Rezept schon vorhanden? Aus Link importieren oder aus Foto
importieren"). On narrow displays the sentence wraps mid-phrase, the links are
small touch targets, and the entries do not look like the actions they are.

## What Changes

- Replace the inline link sentence with the question "Rezept schon vorhanden?"
  on its own line followed by small outline buttons with an icon: "Aus Link"
  and, when photo recognition is configured, "Aus Foto".
- Use the same presentation on all display sizes: the buttons stay
  start-aligned at their natural width, as contextual actions, and fit on one
  line on narrow displays.
- Keep the full action names "Aus Link importieren" and "Aus Foto importieren"
  as the buttons' accessible names.
- Keep the dialogs, their behavior, and the photo dialog's two actions
  unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-import`: the link and photo import entries above the new-recipe form
  become small labelled buttons below the question instead of inline links.

## Impact

- `src/components/recipes/RecipeImport.tsx` (import entry markup) and its
  co-located tests, including `RecipePhotoImport.test.tsx`, which opens the
  photo dialog through the entry.
- No API, data, or dependency changes.
