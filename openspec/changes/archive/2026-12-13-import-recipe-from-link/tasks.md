# Tasks

## 1. Dependencies and import model

- [x] 1.1 Add `undici` and `htmlparser2` as direct dependencies with `npm install` and verify `npm run typecheck` still passes
- [x] 1.2 Create `src/lib/recipe-import/` with the `ImportedRecipe` type and a mapper to a recipe draft (trimming, `sanitizeRecipePreparation`, `recipeSchema` validation without `id`, `revision`, `hasImage`); add co-located Vitest tests for trimming, sanitizing, rejecting a missing name, and empty optional fields, and verify `npm run test` passes

## 2. Parsing

- [x] 2.1 Implement the German ingredient parser (amounts with comma, fractions, Unicode fractions, ranges; unit names and alias table mapped to unit IDs; full-text fallback); add tests for `200 g Mehl`, `2 Esslöffel Öl`, `3 Eier`, `½ TL Salz`, `1-2 Zwiebeln`, and `Salz und Pfeffer`, and verify they pass
- [x] 2.2 Implement ISO 8601 duration formatting to `1 Std. 30 Min.`-style text with tests for minutes only, hours only, combined, invalid, and missing values, and verify they pass
- [x] 2.3 Implement JSON-LD extraction with `htmlparser2`: collect `application/ld+json` blocks, skip invalid JSON, walk arrays and `@graph`, find the first node whose `@type` is or contains `Recipe`; add tests with HTML fixtures (single object, array, `@graph`, invalid block before a valid one, no recipe) and verify they pass
- [x] 2.4 Map schema.org `Recipe` to `ImportedRecipe` per the design table (short `description` to subtitle, `recipeYield`, times, ingredients, instructions as text, `HowToStep`, and `HowToSection` to ordered HTML, first image URL, final URL as source; category, keywords, rating left empty); add tests including a trimmed Chefkoch-like fixture and verify they pass

## 3. Safe fetching

- [x] 3.1 Implement the address block list with `net.BlockList` (loopback, private, link-local, CGNAT, multicast, unspecified, documentation, IPv4-mapped IPv6) and test allowed and blocked IPv4 and IPv6 addresses, and verify they pass
- [x] 3.2 Implement the `undici` fetcher with a connect-time `lookup` check, `http`/`https` only, no URL credentials, at most 5 manual redirects, 10 s timeout, streamed size limits (3 MB HTML, 10 MB images), and a generic `User-Agent`; test against a local test server for success, redirect limit, timeout, oversize, non-2xx status, and a redirect to a blocked address (with the block check injectable for loopback testing), and verify they pass
- [x] 3.3 Implement image import: fetch the image URL, validate type and size like `validateRecipeImage`, re-encode without metadata with `sharp`, and return content type and base64 data or a non-fatal failure flag; test metadata removal, unsupported type, and oversize, and verify they pass

## 4. Share link source

- [x] 4.1 Detect local share links by comparing the origin with `BETTER_AUTH_URL` and matching `/share/<token>` with `shareTokenSchema`; test matching, other origins, other paths, and malformed tokens, and verify they pass
- [x] 4.2 Load an enabled shared recipe and its stored image from the database into `ImportedRecipe` (rating dropped, source copied from the original only, image re-encoded without metadata); add an integration test next to the existing share integration tests for enabled, disabled, and missing shares, confirming the original recipe and share are unchanged, and verify it passes

## 5. Import API

- [x] 5.1 Add an in-memory fixed-window rate limiter keyed by user ID (10 per 10 minutes) with tests for allowing, rejecting, and window reset using fake timers, and verify they pass
- [x] 5.2 Add `POST /api/recipe-import` (`src/routes/api.recipe-import.ts`): `getRecipeSession` authentication, JSON body with URL validation, rate limit before any lookup or fetch, routing to the share or JSON-LD source, mapping, `{ recipe, image?, imageFailed? }` response, `{ error, code }` errors with German messages, `Cache-Control: no-store`, and logs containing only the error code; test unauthenticated, invalid URL, rate limited, unsupported page, share unavailable, image failure, and success, assert that no log call contains the URL or token, and verify `npm run test` passes; do not edit `src/routeTree.gen.ts` by hand

## 6. Import in the signed-in app

- [x] 6.1 Add a client helper that calls the import API, converts the base64 image to a `File`, and builds a draft with a new UUID, empty `initial`, and `image: { action: 'replace', file }`; store it in `RecipeDraftContext` after confirming replacement of an existing dirty new draft with the existing discard message; test the conversion, the confirmation, and declining, and verify they pass
- [x] 6.2 Build the link import form component with the link field, progress state, inline error messages, and a kept link for retry, blocking the submit during synchronization failure; add co-located tests and verify they pass
- [x] 6.3 Remove the split menu button, the import dialog, and the empty-state import action from `RecipesPage` and restore its single "Rezept anlegen" action and its tests; remove the `/import` route with its page, component, and page title, and regenerate `src/routeTree.gen.ts` through the build; verify `npm run test` passes
- [x] 6.4 Keep an `imported` snapshot (values and image) in the imported draft and carry it through `RecipeForm`'s draft cache; replace the form without confirmation when it is not dirty or still equals the snapshot, otherwise ask with the discard message; test empty, unchanged-since-import, edited, and declined cases, and verify they pass
- [x] 6.5 Add the import section above the form for new recipes only in `RecipeEditorPage`: a muted line "Rezept schon online? Aus Link importieren" that expands the link form with a close action, refills the form after each successful import without leaving the page, and keeps the link; test collapsed and expanded states, a second import, the hidden section when editing, and sync-failure blocking, and verify they pass

- [x] 6.6 Replace the expanding import section with a dialog opened from the muted line on `/new` ("Abbrechen", "Importieren", inline errors), closing after a successful import and keeping the last link; update the tests and README, and verify `npm run test` passes

## 7. Shared recipe page

- [x] 7.1 In `SharedRecipePage`, read the session with the Better Auth client and, for a verified session, show "Zu meinen Rezepten hinzufügen" below the divider in place of the account prompt; keep the prompt for signed-out or unverified visitors and hide both for unavailable recipes; extend `SharedRecipePage.test.tsx` for signed-in, signed-out, unverified, and unavailable cases, and verify they pass
- [x] 7.2 Point the add action to `/new` with the token in history state; on `/new`, read the token once, clear it from the history entry, import the shared recipe automatically with progress, and show failures with a retry action without placing the link in the field; test success, failure with retry, and that the token is not part of the URL, and verify they pass

## 8. Documentation and checks

- [x] 8.1 Document the link import on the creation page, supported sources, and fetch safeguards (blocked addresses, limits, in-memory rate limit) in `README.md` and keep the import conventions in `AGENTS.md` current, and verify the descriptions match the implementation
- [x] 8.2 Check in a headless browser against a local stack at a narrow and a wide width that the import section on `/new` imports a JSON-LD recipe page and a local share link, that a second import replaces an unchanged form without asking and asks after manual edits, that the shared-page button opens a prefilled form, that saving stores the recipe with its image, and that leaving the form warns about unsaved changes
- [x] 8.3 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify all succeed

## Workflow follow-up

- Archive the change on the feature branch before merging to `master`.
