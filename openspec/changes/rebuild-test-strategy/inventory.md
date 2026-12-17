# Test inventory

Risk-based review of every test file that existed before this change
(design D9). Each row records the verdict and where its behavior is
covered afterwards. Status moves from `open` to `done` as groups 3 and 5
apply the verdicts.

## Baseline

Measured on 2026-12-17 on the unchanged suite (Vitest 4.1.12,
`@vitest/coverage-v8`, Node 24).

- Run 1 (`npm run test:coverage`, as developers and the former workflow
  ran it): 69 files, 663 tests, 29 skipped integration tests, about 13.5 s
  wall time without coverage.
- Run 2 (same suite with `AUTH_TEST_DATABASE_URL` and
  `SHARE_TEST_DATABASE_URL` pointing to a disposable, migrated PostgreSQL;
  `RECIPE_ELECTRIC_TEST_URL` unset, so one Electric test stays skipped):
  662 passed, 1 skipped.

Coverage per directory (statements and branches in percent; generated code,
`src/components/ui/` and test helpers excluded):

| Directory | Run 1 stmts | Run 1 branches | Run 2 stmts | Run 2 branches |
|---|---:|---:|---:|---:|
| `scripts` | 60.0 | 72.7 | 60.0 | 72.7 |
| `src` | 91.7 | 92.3 | 91.7 | 92.3 |
| `src/components` | 96.7 | 93.6 | 96.7 | 93.6 |
| `src/components/about` | 96.1 | 87.9 | 96.1 | 87.9 |
| `src/components/auth` | 90.0 | 90.8 | 90.0 | 90.8 |
| `src/components/recipes` | 91.3 | 87.0 | 91.3 | 87.0 |
| `src/components/settings` | 91.7 | 78.7 | 91.7 | 78.7 |
| `src/db` | 67.8 | 57.7 | 70.2 | 57.7 |
| `src/lib` | 90.3 | 86.5 | 96.0 | 92.8 |
| `src/lib/recipe-import` | 93.1 | 86.4 | 94.3 | 87.9 |
| `src/routes` | 26.1 | 18.2 | 81.9 | 84.7 |
| **total** | 78.2 | 75.5 | 89.2 | 86.1 |

## Findings

- `src/routes` is covered almost only by the skipped integration suites
  (26 % of statements without them, 82 % with them). The API handlers were
  effectively untested in everyday runs.
- `src/lib/auth.integration.test.ts` deletes all rows of `user` and
  `verification` before each test. Running it in parallel with the other
  integration files against one database made
  `-api.recipe-share.integration.test.ts` fail intermittently with a foreign
  key violation (observed in run 2's first attempt). Resolved by giving
  each integration file its own database cloned from a migrated template
  (design D5); the deletes now only affect their own file.
- The three largest files (`RecipesPage`, `AuthenticatedApp`,
  `auth.integration`) hold 167 of 663 tests. The first two alone take about
  16 s of worker time, more than all other files together.
- Thirteen files fake HTTP by hand. Nine unit files (`AboutPage`,
  `AuthenticatedApp`, `SignedInRecipes`, `SharedRecipePage`,
  `PasswordSettings`, `useAvatar`, `collections`, `recognition-client`,
  `-api.electric.recipes`) move to MSW. `fetcher.server` and `image.server`
  exercise `safeFetch`, which uses undici's own `fetch` that MSW does not
  intercept, and keep their local server (design D3). The two integration
  files route `fetch` to the real handlers in-process, which is intended at
  that level.
- The page components receive their recipe scope as a prop, so component
  tests can inject a scope without module mocks (design D4). All scope
  operations except the shape stream are plain `fetch` calls and can run
  unmodified against MSW.

## Files

Verdicts: keep, keep and extend (receives moved tests), keep with MSW
(replace fetch stubs), review (check duplicates and slow waits in 5.4),
split (see below).

| File | Level now | Tests | ms | Module mocks | fetch stubs | Verdict | Target | Reason | Status |
|---|---|---:|---:|---:|---:|---|---|---|---|
| `scripts/generate-about-assets.test.ts` | unit (node) | 5 | 7 | 0 | 0 | keep | - | Pure build-metadata logic; fast. | done |
| `src/components/about/AboutPage.test.tsx` | component (jsdom) | 3 | 295 | 0 | 1 | keep, extend, MSW | receives AuthenticatedApp #27-34 | About page cases currently live in the shell test. | done |
| `src/components/auth/AuthenticatedApp.test.tsx` | component (jsdom) | 49 | 5124 | 9 | 6 | split | see Split detail | 49 tests, 9 module mocks, 6 fetch stubs; mixes shell, auth forms, about, settings. | done |
| `src/components/auth/AuthPage.test.tsx` | component (jsdom) | 2 | 693 | 2 | 0 | keep, extend | receives AuthenticatedApp #7, #10, #11, #15-21 | Sign-in and registration form cases currently live in the shell test. | done |
| `src/components/auth/RecipeScopeContext.test.tsx` | component (jsdom) | 6 | 47 | 1 | 0 | keep | - | Focused scope lifecycle. | done |
| `src/components/auth/SignedInRecipes.test.tsx` | component (jsdom) | 1 | 360 | 1 | 1 | keep, MSW | - | Focused; replace fetch stub with MSW. | done |
| `src/components/ErrorState.test.tsx` | component (jsdom) | 6 | 317 | 0 | 0 | keep | - | Shared component contract. | done |
| `src/components/FormActions.test.tsx` | component (jsdom) | 4 | 218 | 0 | 0 | keep | - | Shared component contract (layout props). | done |
| `src/components/Loading.test.tsx` | component (jsdom) | 2 | 177 | 0 | 0 | keep | - | Shared component contract. | done |
| `src/components/recipes/importedRecipeDraft.test.ts` | unit (node) | 10 | 5 | 0 | 0 | keep | - | Pure draft logic. | done |
| `src/components/recipes/PreparationEditor.test.tsx` | component (jsdom) | 1 | 164 | 2 | 0 | keep | - | Focused lazy-loading placeholder. | done |
| `src/components/recipes/RecipeEditorPage.test.tsx` | component (jsdom) | 4 | 205 | 4 | 0 | keep, extend | receives RecipesPage #55, #65-71, #80-82, #92-94 | Editor page cases currently live in RecipesPage.test. | done |
| `src/components/recipes/RecipeEmptyState.test.tsx` | component (jsdom) | 1 | 138 | 0 | 0 | keep | - | Focused. | done |
| `src/components/recipes/RecipeForm.test.tsx` | component (jsdom) | 1 | 438 | 2 | 0 | keep, extend | receives RecipesPage #72, #83-85 | Form field cases currently live in RecipesPage.test. | done |
| `src/components/recipes/RecipeImport.hook.test.tsx` | component (jsdom) | 12 | 20 | 1 | 0 | keep | - | Focused hook; network is injected through the scope. | done |
| `src/components/recipes/RecipeImport.test.tsx` | component (jsdom) | 14 | 3011 | 1 | 0 | review | - | 3.0 s for 14 tests; check slow waits and overlap with the hook test (5.4). | done |
| `src/components/recipes/RecipePhotoImport.test.tsx` | component (jsdom) | 14 | 2055 | 2 | 0 | review | - | 2.1 s; check overlap with RecipeImport.hook.test (5.4). | done |
| `src/components/recipes/RecipesPage.test.tsx` | component (jsdom) | 96 | 10795 | 4 | 0 | split | see Split detail | 96 tests, 3237 lines, renders three pages with module mocks for router, react-db and collections. | done |
| `src/components/recipes/SharedRecipePage.test.tsx` | component (jsdom) | 11 | 1117 | 2 | 2 | keep, MSW | - | Focused page; replace fetch stubs with MSW; share journey adds e2e J4. | done |
| `src/components/RouterFallbacks.test.tsx` | component (jsdom) | 2 | 160 | 1 | 0 | keep | - | Focused fallback component. | done |
| `src/components/settings/AvatarEditorForm.test.tsx` | component (jsdom) | 10 | 1687 | 1 | 0 | review | - | 1.7 s; check slow waits (5.4). | done |
| `src/components/settings/AvatarSettings.test.tsx` | component (jsdom) | 5 | 606 | 1 | 0 | keep | - | Focused. | done |
| `src/components/settings/PasswordSettings.test.tsx` | component (jsdom) | 10 | 2824 | 1 | 2 | keep, MSW | - | 2.8 s; replace fetch stubs with MSW and check slow waits. | done |
| `src/components/settings/useAvatar.test.tsx` | component (jsdom) | 5 | 290 | 0 | 4 | keep, MSW | - | Replace fetch stubs with MSW. | done |
| `src/components/settings/UserAvatar.test.tsx` | component (jsdom) | 2 | 103 | 1 | 0 | keep | - | Focused. | done |
| `src/components/ShellErrorBoundary.test.tsx` | component (jsdom) | 3 | 166 | 0 | 0 | keep | - | Focused; draft warning is component behavior. | done |
| `src/db/collections.integration.test.ts` | integration (skipped) | 1 | 0 | 1 | 0 | keep | integration project | Real shape sync against Electric; needs an Electric container in the integration setup or moves to e2e coverage (decided in 3.1). | done |
| `src/db/collections.test.ts` | component (jsdom) | 20 | 1048 | 0 | 11 | keep, MSW | - | Scope behavior; 11 fetch stubs to MSW. | done |
| `src/lib/auth.integration.test.ts` | integration (skipped) | 22 | 0 | 1 | 0 | split | see Split detail | 1650 lines, wipes all users before each test (breaks parallel files). | done |
| `src/lib/auth.test.ts` | unit (node) | 6 | 33 | 1 | 0 | keep | - | Auth configuration unit. | done |
| `src/lib/password-policy.test.ts` | unit (node) | 2 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-image.server.test.ts` | unit (node) | 6 | 35 | 0 | 0 | keep | - | Pure image validation. | done |
| `src/lib/recipe-import/address-policy.server.test.ts` | unit (node) | 31 | 4 | 0 | 0 | keep | - | SSRF policy; pure. | done |
| `src/lib/recipe-import/duration.test.ts` | unit (node) | 18 | 2 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/fetcher.server.test.ts` | unit (node) | 13 | 85 | 0 | 0 | keep | - | safeFetch against a real local server; stays off MSW (design D3). | done |
| `src/lib/recipe-import/image.server.test.ts` | unit (node) | 5 | 50 | 0 | 0 | keep | - | Image download through `safeFetch` against a local server; stays off MSW (design D3). | done |
| `src/lib/recipe-import/ingredients.test.ts` | unit (node) | 14 | 2 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/json-ld.test.ts` | unit (node) | 8 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/mapper.test.ts` | unit (node) | 5 | 5 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/photo-downscale.test.ts` | component (jsdom) | 5 | 4 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/photo.server.test.ts` | unit (node) | 5 | 61 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/preparation-html.test.ts` | unit (node) | 3 | 1 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/rate-limit.server.test.ts` | unit (node) | 8 | 4 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/recognition-client.server.test.ts` | unit (node) | 28 | 188 | 0 | 0 | keep, MSW | - | Hand-written node:http server for a global fetch call; move to MSW (design D3, task 5.3). | done |
| `src/lib/recipe-import/recognition-config.server.test.ts` | unit (node) | 16 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/recognition-mapper.test.ts` | unit (node) | 6 | 5 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/recognition-prompt.test.ts` | unit (node) | 9 | 2 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/recognition-schema.test.ts` | unit (node) | 2 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/schema-org.test.ts` | unit (node) | 10 | 6 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/share-link.test.ts` | unit (node) | 7 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-import/share-source.server.integration.test.ts` | integration (skipped) | 2 | 0 | 0 | 0 | keep | integration project | Own share link resolution needs the real query (design D6). | done |
| `src/lib/recipe-overview-search.test.ts` | unit (node) | 9 | 2 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-preparation.test.ts` | unit (node) | 2 | 2 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-search.test.ts` | unit (node) | 8 | 2 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe-structured-data.test.ts` | unit (node) | 25 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/recipe.test.ts` | unit (node) | 10 | 3 | 0 | 0 | keep | - | Pure. | done |
| `src/lib/router-navigation.test.tsx` | component (jsdom) | 3 | 361 | 0 | 0 | keep | - | Focused router timing. | done |
| `src/lib/seed-recipes.test.ts` | unit (node) | 5 | 9 | 0 | 0 | keep | - | Seed logic with mocked client. | done |
| `src/lib/shared-recipe.server.test.ts` | unit (node) | 8 | 6 | 1 | 0 | keep | - | Failure and logging cases need a mocked DB; real query covered by share integration. | done |
| `src/routes/-api.about.test.ts` | unit (node) | 3 | 14 | 1 | 0 | keep | - | Handler unit. | done |
| `src/routes/-api.electric.recipes.test.ts` | unit (node) | 6 | 20 | 1 | 3 | keep, MSW | - | Proxy caching cases; upstream fetch stubs to MSW. | done |
| `src/routes/-api.recipe-import.test.ts` | unit (node) | 16 | 33 | 3 | 0 | keep | - | Handler unit; share source and fetcher mocked by design. | done |
| `src/routes/-api.recipe-photo-import.test.ts` | unit (node) | 13 | 134 | 2 | 0 | keep | - | Handler unit. | done |
| `src/routes/-api.recipe-share.integration.test.ts` | integration (skipped) | 4 | 0 | 1 | 0 | keep | integration project | Real share authorization and images. | done |
| `src/routes/-recipe-route-pending.test.tsx` | component (jsdom) | 3 | 189 | 0 | 0 | keep | - | Route pending components. | done |
| `src/routes/-share.$token.test.ts` | unit (node) | 4 | 1 | 1 | 0 | keep | - | Head metadata unit. | done |
| `src/server.test.ts` | unit (node) | 8 | 8 | 1 | 0 | keep | - | Server error handling unit. | done |
| `src/service-worker.test.ts` | unit (node) | 4 | 1 | 0 | 0 | keep | - | PWA policy guard. | done |
| `src/theme.test.ts` | unit (node) | 1 | 1 | 0 | 0 | keep | - | Theme token guard. | done |

## Split detail

Targets are planned and may be refined during implementation; a refined
target is recorded here. "each" marks parameterized cases that stay
parameterized. E2E references: J1 registration and sign-in, J2 recipe
create/edit/delete, J3 image upload, J4 share link, J5 overview search and
filters, J6 synchronization outage (design D6).

### `src/lib/auth.integration.test.ts`

| # | Test | Target | Verdict | E2E | Status |
|---:|---|---|---|---|---|
| 1 | migrates existing names without changing account data | `lib/auth-account.integration.test.ts` | move | - | done |
| 2 | uses the normalized email as the name and rejects name updates | `lib/auth-account.integration.test.ts` | move | - | done |
| 3 | validates and saves complete recipes for the signed-in owner | `routes/-api.recipes.integration.test.ts` | move | J2 | done |
| 4 | saves original images atomically and rejects stale or unauthorized edits | `routes/-api.recipes.integration.test.ts` | move | - | done |
| 5 | isolates, validates, and removes custom avatars with the user account | `routes/-api.avatar.integration.test.ts` | move | - | done |
| 6 | reports avatar service failures without caching | `routes/-api.avatar.integration.test.ts` | move | - | done |
| 7 | distinguishes social-only and linked accounts with passwords | `lib/auth-account.integration.test.ts` | move | - | done |
| 8 | enforces password requirements when registering or changing a password | `lib/auth-password.integration.test.ts` | move | - | done |
| 9 | continues to accept existing passwords that do not meet the new rules | `lib/auth-password.integration.test.ts` | move | - | done |
| 10 | changes an existing password while preserving both sessions | `lib/auth-password.integration.test.ts` | move | - | done |
| 11 | requires email verification before sign-in and supports sign-out | `lib/auth-account.integration.test.ts` | move | J1 | done |
| 12 | resets the password and revokes existing sessions | `lib/auth-password.integration.test.ts` | move | - | done |
| 13 | does not disclose account existence on reset requests or delivery failures | `lib/auth-password.integration.test.ts` | move | - | done |
| 14 | enforces expiry, single use, password policy, and separate email verification | `lib/auth-password.integration.test.ts` | move | - | done |
| 15 | restricts recovery redirects and protects token-bearing responses | `lib/auth-password.integration.test.ts` | move | - | done |
| 16 | allows verification email delivery to be retried after SMTP fails | `lib/auth-account.integration.test.ts` | move | - | done |
| 17 | deletes the confirmed user, their auth data, and all their recipes | `lib/auth-deletion.integration.test.ts` | move | - | done |
| 18 | reports notification failure after deleting the account | `lib/auth-deletion.integration.test.ts` | move | - | done |
| 19 | requires a fresh session before direct deletion | `lib/auth-deletion.integration.test.ts` | move | - | done |
| 20 | rejects social sign-in, callbacks, and account linking | `lib/auth-account.integration.test.ts` | move | - | done |
| 21 | sets recipe ownership from the session and prevents cross-user deletion | `routes/-api.recipes.integration.test.ts` | move | - | done |
| 22 | filters Electric shapes by session and rejects client-controlled filters | `routes/-api.electric.recipes.integration.test.ts` | move | - | done |

### `src/components/recipes/RecipesPage.test.tsx`

| # | Test | Target | Verdict | E2E | Status |
|---:|---|---|---|---|---|
| 1 | offers recipe creation when the collection is empty | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 2 | clears every filter from the no-results state | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 3 | opens the browser print dialog for the cooking view | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 4 | prepares the editor while the recipe is read | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 5 | enables sharing and copies the link | `recipes/RecipeSharingControls.test.tsx` | keep | J4 | done |
| 6 | reports a sharing failure without changing the displayed state | `recipes/RecipeSharingControls.test.tsx` | keep | - | done |
| 7 | disables sharing and reports copy failures | `recipes/RecipeSharingControls.test.tsx` | keep | J4 | done |
| 8 | does not show a stale copy success after a later copy fails | `recipes/RecipeSharingControls.test.tsx` | keep | - | done |
| 9 | does not repeat the recipe page heading inside the list | `recipes/RecipesPage.test.tsx` (overview) | merge with #10 | - | done |
| 10 | does not show the introductory recipe-list text | `recipes/RecipesPage.test.tsx` (overview) | merge with #9 | - | done |
| 11 | shows recipe tile metadata without edit or delete actions | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 12 | combines filters, includes descendant categories, excludes unrated recipes, and requires every selected tag | `recipes/RecipesPage.filters.test.tsx` | keep | J5 | done |
| 13 | writes applied filters and sort order to the URL but not drawer edits | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 14 | restores filters and sort order from the URL | `recipes/RecipesPage.filters.test.tsx` | keep | J5 | done |
| 15 | keeps an applied tag from the URL that no recipe has | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 16 | searches recipes while typing and combines the search with filters and sorting | `recipes/RecipesPage.filters.test.tsx` | keep | J5 | done |
| 17 | keeps typed text while the URL catches up and follows external URL changes | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 18 | resets search and filters from the no-match state but keeps the sort order | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 19 | pre-fills the search from the URL and searches stale recipes during a synchronization failure | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 20 | applies filter drafts together and resets them without changing applied filters | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 21 | discards filter drafts on cancel dismissal | `recipes/RecipesPage.filters.test.tsx` | keep (each) | - | done |
| 22 | discards filter drafts on close dismissal | `recipes/RecipesPage.filters.test.tsx` | keep (each) | - | done |
| 23 | discards filter drafts on escape dismissal | `recipes/RecipesPage.filters.test.tsx` | keep (each) | - | done |
| 24 | discards filter drafts on backdrop dismissal | `recipes/RecipesPage.filters.test.tsx` | keep (each) | - | done |
| 25 | shows selected options beyond the first five and expands long tag lists | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 26 | does not offer expansion when the tag group has exactly five options | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 27 | keeps selected synchronized tags available after the recipe list changes | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 28 | keeps drawer footer actions visible outside the scrolling filter body | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 29 | sorts titles and ratings in both directions with unrated recipes last | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 30 | sorts categories and difficulties in both directions with missing values last | `recipes/RecipesPage.filters.test.tsx` | keep | - | done |
| 31 | places recipe creation after the overview controls and clears feedback on click | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 32 | disables recipe creation during loading | `recipes/RecipesPage.test.tsx` (overview) | keep (each) | - | done |
| 33 | disables recipe creation during recipe load errors | `recipes/RecipesPage.test.tsx` (overview): a failure before the first synchronization | keep | - | done |
| 34 | disables recipe creation during synchronization errors | `recipes/RecipesPage.test.tsx` (overview) | keep (each) | - | done |
| 35 | links each entire tile to its recipe even when names match | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 36 | shows all saved details and sanitizes formatted preparation | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 37 | shows a placeholder and positions available metadata above it | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 38 | shows tags near the title without a category | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 39 | shows the category without tags | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 40 | shows saved servings 1 Blech even without ingredients | `recipes/RecipeViewPage.test.tsx` | keep (each) | - | done |
| 41 | shows saved servings 12 Portionen even without ingredients | `recipes/RecipeViewPage.test.tsx` | keep (each) | - | done |
| 42 | shows saved servings ca. 5 Gläser even without ingredients | `recipes/RecipeViewPage.test.tsx` | keep (each) | - | done |
| 43 | shows ingredients without parentheses when servings are absent | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 44 | omits empty tags and keeps a lone difficulty above the placeholder | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 45 | shows edit feedback on the reading view | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 46 | shows easy difficulty using the dashboard badge color | `recipes/RecipeViewPage.test.tsx` | keep (each) | - | done |
| 47 | shows medium difficulty using the dashboard badge color | `recipes/RecipeViewPage.test.tsx` | keep (each) | - | done |
| 48 | shows hard difficulty using the dashboard badge color | `recipes/RecipeViewPage.test.tsx` | keep (each) | - | done |
| 49 | shows live changes and reports when a recipe is deleted elsewhere | `recipes/RecipeViewPage.test.tsx` | keep | J2 | done |
| 50 | reports an inaccessible recipe without rendering collection data | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 51 | ignores a delayed recipe response after the scope and recipe change | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 52 | hides the previous scope until the same recipe is verified again | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 53 | shows a synchronized recipe immediately without another request | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 54 | reports a recipe missing from the synchronized recipes as unavailable | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 55 | shows a spinner instead of the form while the edited recipe loads | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 56 | verifies a directly opened recipe before the first synchronization | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 57 | reports an initial synchronization failure instead of showing the recipe | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 58 | shows a synchronized recipe with a stale warning during a stream failure | `recipes/RecipeViewPage.test.tsx` | keep | J6 | done |
| 59 | reports a missing recipe during a stream failure without claiming deletion | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 60 | clears the stale warning automatically when synchronization recovers | `recipes/RecipeViewPage.test.tsx` | keep | J6 | done |
| 61 | offers a retry when a recipe request fails without a stream failure | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 62 | confirms deletion of only the selected recipe when names are identical | `recipes/RecipeViewPage.test.tsx` | keep | J2 | done |
| 63 | does not delete a recipe when its confirmation is cancelled | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 64 | shows an error when a confirmed recipe deletion fails | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 65 | creates a minimal recipe and returns to the list only after persistence | `recipes/RecipeEditorPage.test.tsx` | keep | J2 | done |
| 66 | shows the loading state on the save button while saving | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 67 | returns to the overview with the selections remembered for the session | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 68 | returns to the reading view after saving or cancelling an edit | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 69 | asks once before discarding an edited recipe | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 70 | bases an edit on the freshly loaded revision even when the session is synchronized | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 71 | reopens the saved recipe at its current revision for a second edit | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 72 | edits the selected recipe, clears the rating, reorders ingredients and reuses tags | `recipes/RecipeForm.test.tsx` | keep | J2 | done |
| 73 | identifies an unnamed ingredient and allows removing it | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 74 | does not mark an untouched empty ingredient row as an unsaved change | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 75 | extends the empty ingredient field across the action column | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 76 | adds a row when selecting a unit after existing ingredients | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 77 | reorders ingredients by dragging a row with a touch pointer | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 78 | keeps the original order when keyboard dragging is cancelled | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 79 | keeps the unit selector and remove button interactive without dragging | `recipes/IngredientTable.test.tsx` | keep | - | done |
| 80 | retains the complete draft on image errors and conflicts and confirms reload | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 81 | blocks in-app navigation but not browser unload for an unsaved draft | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 82 | restores a draft after session revalidation without carrying it to a new session | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 83 | edits formatted preparation and removes an existing image | `recipes/RecipeForm.test.tsx` | keep | - | done |
| 84 | shows the drag-and-drop upload area without a metadata notice | `recipes/RecipeForm.test.tsx` | keep | - | done |
| 85 | changes and removes a selected recipe image | `recipes/RecipeForm.test.tsx` | keep | J3 | done |
| 86 | shows a synchronization failure instead of an empty-list success | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 87 | keeps synchronized recipes readable with a warning during a stream failure | `recipes/RecipesPage.test.tsx` (overview) | keep | J6 | done |
| 88 | restores normal recipe actions when synchronization recovers | `recipes/RecipesPage.test.tsx` (overview) | keep | J6 | done |
| 89 | replaces a failed list image with a compact fallback | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 90 | blocks a confirmed deletion from an already open dialog when synchronization fails | `recipes/RecipeViewPage.test.tsx` | keep | - | done |
| 91 | blocks opening a new editing session during a synchronization failure | `recipes/RecipeEditorPage.test.tsx` (refined: it renders the editor at `/new`) | keep | - | done |
| 92 | blocks a new edit session via direct navigation during a synchronization failure | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 93 | keeps an open draft locally editable while saving is disabled, without saving on recovery | `recipes/RecipeEditorPage.test.tsx` | keep | J6 | done |
| 94 | prevents direct form submission during a synchronization failure | `recipes/RecipeEditorPage.test.tsx` | keep | - | done |
| 95 | shows placeholder tiles below the toolbar while recipes are loading | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |
| 96 | replaces the placeholder tiles with recipes, the empty state, or a synchronization error | `recipes/RecipesPage.test.tsx` (overview) | keep | - | done |

### `src/components/auth/AuthenticatedApp.test.tsx`

| # | Test | Target | Verdict | E2E | Status |
|---:|---|---|---|---|---|
| 1 | allows the appearance menu to be operated with the keyboard | `ThemeSelect.test.tsx` | move | - | done |
| 2 | defaults to system and follows changes to the system appearance | `ThemeSelect.test.tsx` | move | - | done |
| 3 | persists the selected appearance across session changes and remounts | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 4 | does not render recipes without a verified session | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 5 | does not expose recipes while the initial session is unresolved | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 6 | does not render recipes for a session with an unverified email | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 7 | shows the email verification state after registration | `auth/AuthPage.test.tsx` | move | J1 | done |
| 8 | preserves the registration notice through a session refresh until returning to sign-in | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 9 | preserves the verification notice during visibility checks and session errors | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 10 | submits email sign-in credentials | `auth/AuthPage.test.tsx` | move | J1 | done |
| 11 | requests a password reset with neutral feedback and handles request failures | `auth/AuthPage.test.tsx` | move | - | done |
| 12 | validates and submits a new password from a reset link | `auth/ResetPasswordPage.test.tsx` | move | - | done |
| 13 | offers a new link for missing or rejected reset tokens | `auth/ResetPasswordPage.test.tsx` | move | - | done |
| 14 | reports password policy and reset service failures | `auth/ResetPasswordPage.test.tsx` | move | - | done |
| 15 | does not offer social sign-in during sign-in or registration | `auth/AuthPage.test.tsx` | move | - | done |
| 16 | shows authentication failures to the user | `auth/AuthPage.test.tsx` | move | - | done |
| 17 | validates password requirements as the user types and prevents invalid registration | `auth/AuthPage.test.tsx` | move | - | done |
| 18 | toggles password visibility in both modes and keeps the mode switch as an inline action | `auth/AuthPage.test.tsx` | move | - | done |
| 19 | explains the length limit only when an overlong password is submitted | `auth/AuthPage.test.tsx` | move | - | done |
| 20 | translates a server-side password policy error | `auth/AuthPage.test.tsx` | move | - | done |
| 21 | lets an unverified user resend the verification email and shows delivery errors | `auth/AuthPage.test.tsx` | move | - | done |
| 22 | renders recipes only for a verified session and supports sign-out | `auth/AuthenticatedApp.test.tsx` (shell) | keep | J1 | done |
| 23 | shows the new route title in the signed-in shell | `auth/SignedInContent.test.tsx` | move (each) | - | done |
| 24 | shows the edit route title in the signed-in shell | `auth/SignedInContent.test.tsx` | move (each) | - | done |
| 25 | shows the settings route title in the signed-in shell | `auth/SignedInContent.test.tsx` | move (each) | - | done |
| 26 | shows the about route title in the signed-in shell | `auth/SignedInContent.test.tsx` | move (each) | - | done |
| 27 | displays the build version and dated functionality changes | `about/AboutPage.test.tsx` | move | - | done |
| 28 | initially shows 10 changelog entries and reveals older entries in batches | `about/AboutPage.test.tsx` | move | - | done |
| 29 | shows an empty state when the changelog has no matching commits | `about/AboutPage.test.tsx` | move | - | done |
| 30 | loads and displays all software components and available licenses on demand | `about/AboutPage.test.tsx` | move | - | done |
| 31 | shows spinners while transparency data and the inventory load | `about/AboutPage.test.tsx` | move | - | done |
| 32 | shows an empty state when the software inventory has no components | `about/AboutPage.test.tsx` | move | - | done |
| 33 | reports when the software inventory asset cannot be loaded | `about/AboutPage.test.tsx` | move | - | done |
| 34 | reports unavailable transparency data and retries it in place | `about/AboutPage.test.tsx` | move | - | done |
| 35 | confirms before signing out with an unsaved recipe draft | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 36 | passes the session email to both header and settings avatars | `auth/AuthenticatedApp.test.tsx` (shell; refined: the shell chooses the email) | keep | - | done |
| 37 | opens and dismisses the avatar menu with the keyboard | `auth/SignedInContent.test.tsx` | move | - | done |
| 38 | reports sign-out failures from the avatar menu | `auth/SignedInContent.test.tsx` | move | - | done |
| 39 | keeps password confirmation through revalidation but not across sessions | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 40 | remembers overview selections through revalidation but not across sessions | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 41 | preserves recipe state while revalidating and replaces it for a new session | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 42 | hides recipes offline and until the session has been revalidated | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 43 | hides recipes while a tab is hidden and until focus revalidation finishes | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 44 | requires explicit confirmation before requesting account deletion | `settings/SettingsPage.test.tsx`; the deletion notice it rendered is asserted in the shell (#45) | move | - | done |
| 45 | shows deletion and email failure through session revalidation but not across accounts | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 46 | does not expose settings to an unverified session | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 47 | reports an account deletion request failure in settings | `settings/SettingsPage.test.tsx` | move | - | done |
| 48 | does not render stale recipes when session revalidation fails | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |
| 49 | retries the session check from the error state without reloading the page | `auth/AuthenticatedApp.test.tsx` (shell) | keep | - | done |

## Spec coverage of split files

No test of a split file is removed: every one of the 167 tests above has a
target (two are merged), so each spec scenario they back keeps a test by
construction. The table records, per requirement whose scenarios are backed
mainly by the split files, the planned unit target and the e2e journey that
adds an end-to-end check. Requirements of the same specs that are already
tested in focused files (for example `RecipeScopeContext`, `FormActions`,
`ErrorState`, `Loading`, `ShellErrorBoundary`) are unaffected and not
listed.

| Spec | Requirement | Unit/component target | Integration | E2E |
|---|---|---|---|---|
| recipe-management | View synchronized recipes in tiles | `RecipesPage.test.tsx` | - | J2 |
| recipe-management | Read a recipe | `RecipeViewPage.test.tsx` | - | J2 |
| recipe-management | Present recipe tile metadata and actions | `RecipesPage.test.tsx` | - | - |
| recipe-management | Create recipes | `RecipeEditorPage.test.tsx` | `-api.recipes.integration` | J2 |
| recipe-management | Delete recipes | `RecipeViewPage.test.tsx` | `-api.recipes.integration` | J2 |
| recipe-management | Display errors | `RecipeViewPage.test.tsx`, `RecipeEditorPage.test.tsx` | - | - |
| recipe-management | Delete recipes when an account is deleted | `SettingsPage.test.tsx` | `auth-deletion.integration` | - |
| recipe-management | Capture recipe details | `RecipeForm.test.tsx` | `-api.recipes.integration` | J2 |
| recipe-management | Manage recipe ingredients | `IngredientTable.test.tsx` | - | - |
| recipe-management | Choose predefined categories and units | `RecipeForm.test.tsx`, `IngredientTable.test.tsx` | - | - |
| recipe-management | Manage personal recipe tags | `RecipeForm.test.tsx` | - | - |
| recipe-management | Edit formatted preparation | `RecipeForm.test.tsx` | - | - |
| recipe-management | Manage a recipe image | `RecipeForm.test.tsx` | `-api.recipes.integration` | J3 |
| recipe-management | Edit owned recipes safely | `RecipeEditorPage.test.tsx` | `-api.recipes.integration` | J2 |
| recipe-management | Detect concurrent recipe edits | `RecipeEditorPage.test.tsx` | `-api.recipes.integration` | - |
| recipe-management | Navigate recipe forms | `RecipeEditorPage.test.tsx` | - | - |
| recipe-management | Preserve the current page during session revalidation | `AuthenticatedApp.test.tsx` (shell) | - | - |
| recipe-management | Guide users through empty recipe lists | `RecipesPage.test.tsx` | - | - |
| recipe-management | Read synchronized recipes during synchronization failures | `RecipesPage.test.tsx`, `RecipeViewPage.test.tsx` | - | J6 |
| recipe-management | Prevent recipe changes during synchronization failures | `RecipeViewPage.test.tsx`, `RecipeEditorPage.test.tsx` | - | J6 |
| recipe-management | Keep overview selections in the URL | `RecipesPage.filters.test.tsx` | - | J5 |
| recipe-management | Search recipes in the overview | `RecipesPage.filters.test.tsx` | - | J5 |
| recipe-management | Keep synchronized recipes across navigation | `RecipeViewPage.test.tsx` | - | J2 |
| recipe-management | Show placeholder tiles while the overview loads | `RecipesPage.test.tsx` | - | - |
| recipe-sharing | Control sharing of an owned recipe | `RecipeSharingControls.test.tsx` | `-api.recipe-share.integration` | J4 |
| recipe-sharing | Print a recipe | `RecipeViewPage.test.tsx` | - | - |
| user-auth | Email registration and sign-in | `AuthPage.test.tsx` | `auth-account.integration` | J1 |
| user-auth | Show registration verification instructions | `AuthPage.test.tsx`, `AuthenticatedApp.test.tsx` (shell) | - | J1 |
| user-auth | End a user session | `AuthenticatedApp.test.tsx` (shell), `SignedInContent.test.tsx` | `auth-account.integration` | J1 |
| user-auth | Delete one's own account | `SettingsPage.test.tsx` | `auth-deletion.integration` | - |
| user-auth | Request password recovery | `AuthPage.test.tsx` | `auth-password.integration` | - |
| user-auth | Reset a forgotten password | `ResetPasswordPage.test.tsx` | `auth-password.integration` | - |
| signed-in-navigation | Signed-in header | `SignedInContent.test.tsx` | - | - |
| signed-in-navigation | Avatar account menu | `SignedInContent.test.tsx` | - | - |
| signed-in-navigation | Preserve signed-in session behavior | `AuthenticatedApp.test.tsx` (shell) | - | - |
| application-transparency | Show deployed build version | `AboutPage.test.tsx` | - | - |
| application-transparency | Show functionality changelog | `AboutPage.test.tsx` | - | - |
| application-transparency | Show complete software bill of materials | `AboutPage.test.tsx` | - | - |
| appearance-preferences | Select an application appearance | `ThemeSelect.test.tsx` | - | - |
| appearance-preferences | Persist the browser's appearance choice | `AuthenticatedApp.test.tsx` (shell) | - | - |

## Group 3 notes

- No route unit test was marked "lift". The route tests that mock the
  database (`shared-recipe.server`, `-api.recipe-import`) cover failure,
  logging and token-handling cases a real database cannot produce on demand;
  authorization and persistence with a real database are covered by the
  integration files (`-api.recipes`, `-api.recipe-share`, `-api.avatar`,
  `-api.electric.recipes`, `auth-*`).
- `auth.integration.test.ts` was split verbatim into six topic files; the
  shared sign-up and verification helpers moved to
  `src/test/integration/auth.ts`, the captured email transport to
  `src/test/integration/email.ts`.
- The integration level now has 30 tests in 10 files (29 former plus an
  environment guard) and passed with shuffle seeds 4711, 90210 and 1337.

## Group 4 notes

- Six journeys planned, five green: J1 registration, J2 recipe
  create/edit/delete followed live by a second tab, J3 image upload, J4
  share link, J5 overview search and filter. A full run including the
  production build takes about 30 s.
- J6 synchronization outage revealed a product defect. The ElectricSQL
  client (1.5.28) retries network errors and 5xx responses forever without
  calling `onError`; the app's synchronization failure state is only
  reached through non-retryable 4xx responses (for example an expired
  session). With ElectricSQL stopped, the overview shows no stale warning
  and changes stay enabled; saving a new recipe writes it to the database,
  but the form reports "Timeout waiting for txId: …" after about 10 s.
  Unit tests did not catch this because they set the synchronization
  status directly. J6 is kept as `test.fixme`; the fix is a separate
  change (decided 2026-12-17).
- Failure evidence was verified with failing exploration runs: Playwright
  kept screenshot, video, trace and error context under `test-results/`.

## Group 5 notes

- Unit level after the rebuild: 78 files, 675 tests passing; see the
  coverage comparison below for wall time.
- `RecipesPage.test.tsx` (96 tests) is replaced by `RecipesPage.test.tsx`
  (overview), `RecipesPage.filters.test.tsx`, `RecipeViewPage.test.tsx`,
  `RecipeSharingControls.test.tsx`, `RecipeEditorPage.test.tsx`,
  `RecipeForm.test.tsx` and `IngredientTable.test.tsx`. None of them mocks
  the router, `@tanstack/react-db` or `@/db/collections`; synchronization
  states come from the in-memory stream (`stream.fail()`,
  `stream.recover()`), requests from MSW.
- `AuthenticatedApp.test.tsx` (49 tests) is split into the shell (18),
  `ThemeSelect`, `AuthPage`, `ResetPasswordPage`, `SignedInContent`,
  `AboutPage` and `SettingsPage`. The shell keeps its module mocks for the
  session hook, the broadcast and scope disposal, which tests must drive
  directly; the auth forms use the real Better Auth client against MSW.
- New error-case unit tests from the review of `lib/**` and `routes/-api.*`
  (5.5): `-api.recipes.test.ts` (request size, body, type, JSON, form data,
  revision and id validation, 401 per method) and `-api.avatar.test.ts`
  (401 per method, content type, declared and streamed size, format,
  shape and dimension checks), both without a database, plus
  `auth-errors.test.ts`. In `api.recipes.ts` the "Ungültige
  Rezeptversion." branch is unreachable: a missing revision is already
  rejected as "Ungültiges Rezept.".
- Component review (5.4): `RecipeImport`, `RecipePhotoImport`,
  `AvatarEditorForm`, `SharedRecipePage` and `PasswordSettings` have no
  fixed waits and no duplicate cases. Their `setTimeout(0)` waits are
  deliberate checks that a late answer after cancelling has no effect;
  their slowest tests type full passwords.
- Test infrastructure findings:
  - MSW now starts when the setup file loads. Clients that keep the `fetch`
    they find at import time (Better Auth) were otherwise not intercepted
    and sent real requests to `localhost:3000`.
  - jsdom's `FormData`, `Blob` and `File` cannot pass through Node's
    `fetch`. Tests that send files use `stubNodeFormData()` from
    `src/test/node-form-data.ts`.
  - `ResizeObserver` and `window.scrollTo` are provided once in
    `src/test/setup.ts` instead of per file.
  - The test scope's `collection: 'error'` mode threw into rendering
    instead of modelling a production state and was removed; a failure
    before the first synchronization is `collection: 'loading'` plus
    `stream.fail()`.
- Behavior observed while converting `collections.test.ts`: disposing a
  scope aborts a running save, so the save rejects with the browser's
  abort error rather than "Die Sitzung wurde beendet."; the old stub
  ignored the abort signal. The session has ended at that point, so no
  message reaches the user; recorded, not changed.

## Link import coverage (5.6)

Checked against design D6: the link import is covered without e2e.

| Part | Level | Covering tests |
|---|---|---|
| `safeFetch` (address policy at connect time, redirects, time and size limits) | unit, local server | `recipe-import/fetcher.server.test.ts`, `recipe-import/address-policy.server.test.ts` |
| Parsing (JSON-LD, schema.org, durations, ingredients, preparation HTML) | unit | `json-ld.test.ts`, `schema-org.test.ts`, `duration.test.ts`, `ingredients.test.ts`, `preparation-html.test.ts` |
| Mapping to the draft | unit | `mapper.test.ts`, `components/recipes/importedRecipeDraft.test.ts` |
| Image download and metadata stripping | unit, local server | `recipe-import/image.server.test.ts` |
| Orchestration and API handler (authentication, rate limit, error codes, charset decoding, image failure, local share links without HTTP) | unit, `safeFetch` and share source mocked | `routes/-api.recipe-import.test.ts` (charset and image-less cases added in 5.6), `recipe-import/share-link.test.ts` |
| Own share links resolved from the database | integration | `recipe-import/share-source.server.integration.test.ts` |
| Draft replacement and confirmation in the component | component | `components/recipes/RecipeImport.test.tsx`, `RecipeEditorPage.test.tsx` (import section) |

## Coverage after the rebuild (5.7)

Measured on 2026-12-17 after group 5. "Unit" is `npm run test` with
coverage (the per-pull-request unit job); "All" is `npm run test:coverage`
(unit and integration, every integration test running against the
disposable environment; nothing skipped).

- Unit level: 78 files, 675 tests, 10.7 to 11.4 s wall time without
  coverage (baseline Run 1: 13.5 s for 69 files and 663 tests).
- Unit and integration: 705 tests, about 16 s wall time with coverage,
  including the PostgreSQL and ElectricSQL containers.

| Directory | Baseline Run 1 stmts / branches | Unit stmts / branches | Baseline Run 2 stmts / branches | All stmts / branches |
|---|---:|---:|---:|---:|
| `scripts` | 60.0 / 72.7 | 60.0 / 72.7 | 60.0 / 72.7 | 60.0 / 72.7 |
| `src` | 91.7 / 92.3 | 91.7 / 92.3 | 91.7 / 92.3 | 91.7 / 92.3 |
| `src/components` | 96.7 / 93.6 | 96.7 / 93.6 | 96.7 / 93.6 | 96.7 / 93.6 |
| `src/components/about` | 96.1 / 87.9 | 96.1 / 87.9 | 96.1 / 87.9 | 96.1 / 87.9 |
| `src/components/auth` | 90.0 / 90.8 | 90.0 / 90.8 | 90.0 / 90.8 | 90.0 / 90.8 |
| `src/components/recipes` | 91.3 / 87.0 | 91.7 / 87.4 | 91.3 / 87.0 | 91.7 / 87.4 |
| `src/components/settings` | 91.7 / 78.7 | 91.7 / 78.7 | 91.7 / 78.7 | 91.7 / 78.7 |
| `src/db` | 67.8 / 57.7 | 84.2 / 84.0 | 70.2 / 57.7 | 87.0 / 86.0 |
| `src/lib` | 90.3 / 86.5 | 90.3 / 86.5 | 96.0 / 92.8 | 96.0 / 92.8 |
| `src/lib/recipe-import` | 93.1 / 86.4 | 93.1 / 86.8 | 94.3 / 87.9 | 94.3 / 88.4 |
| `src/routes` | 26.1 / 18.2 | 50.2 / 44.7 | 81.9 / 84.7 | 85.3 / 91.8 |
| **total** | 78.2 / 75.5 | 83.6 / 80.7 | 89.2 / 86.1 | 90.8 / 88.5 |

- No directory dropped. Component coverage stayed level although the
  rebuilt tests no longer mock the router, `@tanstack/react-db` or
  `@/db/collections`: the same behavior is now reached through the real
  modules.
- `src/db` rose because the component tests run the real recipe scope
  (`createRecipeScope` with the in-memory collection) instead of mocking
  it, and the Electric collection test runs in the integration level.
- `src/routes` rose at the unit level through the new request validation
  tests for `api.recipes` and `api.avatar`, and overall through the
  integration files that now always run.
- `src/lib/auth.ts` remains mostly covered by integration only; its unit
  test covers configuration.
