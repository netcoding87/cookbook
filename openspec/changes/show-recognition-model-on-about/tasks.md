# Tasks

## 1. Server-side runtime information

- [ ] 1.1 Add a pure helper next to `readRecognitionConfig` that returns `{ recognitionModel }` (model only when recognition is fully configured, otherwise `null`) and verify with unit tests for complete config, missing base URL, invalid base URL, missing model, and that no base URL, API key or limit appears in the result
- [ ] 1.2 Add an authenticated GET server function for About runtime information that rejects requests without a session and sets `Cache-Control: private, no-store`, and verify with tests for signed-in (model returned) and signed-out (rejected, no model) requests

## 2. About page

- [ ] 2.1 Load the runtime information in `loadAboutData` alongside `version.json` and `changelog.json`, validate it with zod, and route failures to the existing page-level `ErrorState`; verify with a component test that a failed request shows the retry state
- [ ] 2.2 Render a "Fotoerkennung" row after "Commit" in the "Version" section only when a model is present; verify with component tests for configured (row with model shown) and not configured (no row)
- [ ] 2.3 Document the new entry in the README section "About page and build information" (shown only when `RECIPE_VISION_*` is fully configured, model identifier only) and verify the text matches the implemented behavior

## 3. Verification

- [ ] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build`, and verify all pass
- [ ] 3.2 Open the About page in a running app with and without `RECIPE_VISION_*` configured and verify the row appears only when configured

## Workflow follow-up

- Archive the change on the feature branch before merging to `master`.
