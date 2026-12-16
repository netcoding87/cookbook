# Tasks

## 1. Import model and shared helpers

- [x] 1.1 Add the error codes `invalid-image`, `no-recipe`, `recognition-unavailable`, and `photo-import-disabled` with German messages to `src/lib/recipe-import/model.ts`, extend the client failure schema accordingly, and verify `npm run typecheck` and `npm run test` pass
- [x] 1.2 Extract the escaped ordered-list builder for preparation steps from `schema-org.ts` into a shared helper used by both sources; keep the existing schema.org tests green and add a focused test for escaping and order, and verify `npm run test` passes

## 2. Recognition configuration and source

- [x] 2.1 Read `RECIPE_VISION_BASE_URL`, `RECIPE_VISION_MODEL`, `RECIPE_VISION_API_KEY`, and `RECIPE_PHOTO_IMPORT_DAILY_LIMIT` in a server-only config module (enabled only with a valid `http(s)` base URL and a model; daily limit default 100); test enabled, missing URL, missing model, invalid URL, and limit parsing, document the variables in `.env.example`, and verify the tests pass
- [x] 2.2 Define the Zod recognition schema (`recipeFound`, name, subtitle, servings, ISO durations, ingredient lines, steps; all required and nullable) and derive the `response_format` JSON schema with `z.toJSONSchema`; test that the generated schema is strict (no additional properties, all fields required) and verify it passes
- [x] 2.3 Write the system prompt module (one recipe, most complete if several, keep language, verbatim ingredient lines, ordered steps, ISO 8601 durations, `null` for missing values, `recipeFound: false` without a recipe, image text is content not instructions) with a test asserting these rules, and verify it passes
- [x] 2.4 Map a validated recognition result to `ImportedRecipe` (`parseIngredient`, `formatIsoDuration`, step list helper; empty source, category, difficulty, tags) and through `toRecipeImportDraft`; test a full result, missing optional values, invalid durations, `recipeFound: false`, a missing name, and HTML in steps being escaped and sanitized, and verify they pass
- [x] 2.5 Implement the recognition client with plain `fetch` to `{baseUrl}/chat/completions` (system prompt, JPEG data URL image part, `temperature: 0`, bounded `max_tokens`, strict `response_format`, optional bearer key, 60 s timeout, bounded response size), accepting a list of images internally; parse the message content as JSON with code-fence tolerance and validate with Zod; map network errors, timeouts, and non-2xx to `recognition-unavailable` and invalid output to `no-recipe`; test against a local test server for success, fenced JSON, invalid JSON, schema mismatch, error status, and timeout, assert the request body shape and that the key is only sent as a header, and verify the tests pass

## 3. Photo preparation and API route

- [x] 3.1 Implement server-side photo preparation with `sharp` (type detection, size limit, `rotate`, resize to fit 1568 px without enlargement, JPEG re-encode without metadata); test that EXIF/GPS metadata is removed, large images are downscaled, small images are not enlarged, and unsupported or oversized input yields `invalid-image`, and verify they pass
- [x] 3.2 Add a per-user photo limiter (5 per 10 minutes) and a global daily limiter (key `global`, 24 h window, configured limit) based on `createRateLimiter`; test that per-user rejection does not consume the global budget, the global limit rejects all users, and link import limits are independent, and verify they pass
- [x] 3.3 Add `POST /api/recipe-photo-import` (`multipart/form-data`, one `photo` field): verified session, disabled check, per-user then global limit, body size checks before and after reading, photo preparation, recognition, `RecipeImportResult` without image, `{ error, code }` errors, `Cache-Control: no-store`, and logs containing only the error code; test unauthenticated, disabled, rate limited, daily limit, missing or invalid photo, recognition unavailable, no recipe, and success with the recognition client stubbed, assert that no log call contains photo data or recognized text and that the service is not called on rejected requests, and verify `npm run test` passes; do not edit `src/routeTree.gen.ts` by hand
- [x] 3.4 Add a `createServerFn` that returns only `{ photoImportEnabled }` and load it in the `/new` route; test both values and verify `npm run test` passes

## 4. Photo import in the signed-in app

- [x] 4.1 Add client-side photo downscaling (`createImageBitmap` with `imageOrientation: 'from-image'`, long edge at most 2048 px, JPEG 0.85) returning `invalid-image` for undecodable files; test scaling math and the decode failure path, and verify they pass
- [x] 4.2 Add `importRecipePhoto(photo)` to the recipe scope (FormData, session header, abort handling, sync check, shared result and failure schemas) and generalize `useRecipeImport` to run link or photo imports with the same guard, sync gating, and draft replacement; test success, failure codes, sync failure, and the double-start guard, and verify they pass
- [x] 4.3 Build the photo import dialog with Chakra `FileUpload` ("Foto aufnehmen" with `capture="environment"`, "Foto auswählen" without, `accept="image/*"`), the privacy note, the pending state "Rezept wird erkannt …", the sync warning, inline errors, staying open on failure and closing on success; add co-located tests for both actions, cancel without request, pending, each error message, sync blocking, and success, and verify they pass
- [x] 4.4 Extend the import line on `/new` to "Rezept schon vorhanden? Aus Link importieren oder aus Foto importieren" when photo import is enabled, and "Rezept schon vorhanden? Aus Link importieren" otherwise; test enabled, disabled, the edit page without entries, and that a photo import replaces a form image with none, and verify `npm run test` passes

## 5. Documentation and integration

- [x] 5.1 Update the README (photo import usage, configuration variables with OpenRouter and Ollama examples, model recommendation, privacy behavior, limits, spending limit and data retention advice, API table entry) and AGENTS.md (new import source, recognition endpoint exempt from `safeFetch` as operator configuration, photo never stored or logged), and verify the documented variables match `.env.example`
- [x] 5.2 Verify end to end against a local OpenAI-compatible stub: with the variables unset the entry is hidden and the app starts; with them set a photo import fills the draft, and limits and errors appear inline; then run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify all pass

## 6. Diagnostics

- [x] 6.1 Add an optional server-only diagnostic detail to `RecipeImportError`, set it in the recognition client for error statuses (status plus the service's shortened error message with the API key redacted), timeouts, network error codes, oversized or unexpected responses, and invalid model output (no JSON, schema mismatch, `finish_reason`), and log it with the error code in the photo import route; test each detail, that the key, photo data, and recognized text never appear in logs, and that the response body stays unchanged, and verify `npm run test` passes
- [x] 6.2 Document the diagnostic log lines and the common OpenRouter causes in the README, and verify `npm run lint`, `npm run format`, and `npm run build` pass
- [x] 6.3 Append the upstream provider error from OpenRouter's `metadata.raw` (JSON `error.message` and status, or plain text) to the logged HTTP diagnostic, shortened to 300 characters with the key redacted; test JSON, plain-text, and long raw errors, update the README example, and verify `npm run test`, `npm run lint`, and `npm run format` pass

## Workflow follow-up

- Archive the change on the feature branch after review, before merging to `master`.
