# Proposal

## Why

Many recipes exist only on paper: in printed cookbooks, magazines, or
handwritten family recipe cards. The link import cannot reach them, so users
still have to type them in by hand. A photo import closes this gap and builds
on the import foundation from the link import (`ImportedRecipe`, mapper, draft
replacement).

## What Changes

- Add a photo import on the "Rezept anlegen" page: the existing import line
  above the form gains a second entry, "aus Foto importieren", that opens a dialog with
  two actions: take a photo with the device camera or choose an existing photo.
  Exactly one photo is imported per scan.
- Recognize the recipe with a vision-capable language model reached through a
  generic OpenAI-compatible chat completions interface. The operator configures
  endpoint, API key, and model at runtime; OpenRouter with a Claude model is
  the documented recommendation, a self-hosted endpoint such as Ollama is
  possible. Without this configuration the photo import is not offered and the
  application works as before.
- The model returns structured recipe data that runs through the existing
  import pipeline: ingredient lines are split by the existing ingredient
  parser, durations are formatted like link imports, and the result is
  validated and sanitized by the existing mapper. The result fills the form as
  an unsaved draft, with the same replace-and-confirm behavior as the link
  import.
- When a photo shows several recipes, the most complete one is imported. When
  it shows no recognizable recipe, the user is told so and the form is
  unchanged.
- The photo is used only for recognition: it never becomes the recipe image,
  is not stored, and is not written to logs. It is downscaled in the browser
  and re-encoded on the server without metadata before it is sent to the
  model. The dialog tells the user that the photo is sent to a recognition
  service.
- Limit costs: a per-user limit for photo imports, separate from the link
  import limit, and a configurable global daily limit. The README recommends a
  spending limit on the API key.
- Report invalid photos, unrecognized recipes, and an unavailable recognition
  service with targeted inline messages. Block photo imports during
  synchronization failures like other imports.

Out of scope: several photos per recipe, choosing between several recipes on
one photo, AI-based extraction for link pages without structured data, and
pasting recipe text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-import`: adds the photo import as a second import source, its entry
  on the creation page, recognition and mapping rules, photo handling and
  privacy, its own limits, and its failure messages. Existing link-import
  requirements are generalized where they describe the shared entry and draft
  behavior.
- `application-deployment`: the recognition service is optional runtime
  configuration whose credentials are kept out of the repository; the
  application starts and works without it.

## Impact

- New authenticated, rate-limited server route for photo imports that accepts
  one image and returns the same import result shape as the link import,
  without an image.
- New import source in `src/lib/recipe-import/` that prepares the photo with
  `sharp`, calls the configured OpenAI-compatible endpoint with a JSON schema
  response format, validates the answer with Zod, and produces
  `ImportedRecipe`. Reuses `parseIngredient`, `formatIsoDuration`, the mapper,
  the rate limiter, and the image validation helpers.
- `RecipeImport` UI: the import line, a photo dialog with camera and file
  inputs, client-side downscaling, and the shared import hook for sync gating
  and draft replacement. A server function or loader exposes whether photo
  import is configured.
- New environment variables for endpoint, API key, model, and daily limit in
  `.env.example`; no new database tables. A dependency for the OpenAI-compatible
  API may be added if plain `fetch` proves insufficient.
- README and AGENTS.md: document the photo import, its configuration, privacy
  behavior, and cost limits.
