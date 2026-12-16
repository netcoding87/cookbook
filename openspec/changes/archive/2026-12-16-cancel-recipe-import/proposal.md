# Proposal

## Why

A running link or photo import currently locks its dialog: cancel, Escape and
clicks outside are ignored until the request ends. The link import ends within
seconds, but photo recognition may take up to a minute, so users are stuck in
the dialog with no way out. The lock was carried over from the link dialog and
was never an intended part of the photo import.

## What Changes

- Closing the link or photo import dialog while an import is running cancels
  that import: the request is aborted, the dialog closes, the form stays
  unchanged and no error is shown.
- A response that still arrives after cancelling is ignored.
- Leaving the page for a new recipe cancels a running import the same way.
- When the client aborts a photo import, the server stops waiting for the
  recognition service instead of finishing the model call (best effort).
- A cancelled photo import still counts against the photo import limits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-import`: running link and photo imports can be cancelled from their
  dialogs.

## Impact

- `src/components/recipes/RecipeImport.tsx` (`useRecipeImport`, link dialog)
  and `src/components/recipes/RecipePhotoImport.tsx` (photo dialog).
- `src/db/collections.ts`: `importRecipe` and `importRecipePhoto` accept an
  abort signal.
- `src/routes/api.recipe-photo-import.ts` and
  `src/lib/recipe-import/recognition-client.server.ts`: the request's abort
  signal reaches the recognition call.
- No API, schema or configuration changes.
