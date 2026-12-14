# Tasks

## 1. Overview search schema

- [x] 1.1 Add a tolerant `zod` search schema (category, difficulty, tag, rating, sort) with per-field defaults to `src/routes/_app.index.tsx`, strip default values with `stripSearchParams`, and verify with focused Vitest tests that valid values round-trip, invalid values fall back to defaults, and unknown tags are kept
- [x] 1.2 Regenerate the route tree via the dev/build tooling (no hand edits to `src/routeTree.gen.ts`) and verify `npm run typecheck` passes

## 2. Overview reads and writes the URL

- [x] 2.1 Replace applied filter and sort `useState` in `RecipesPage` with the route search and navigation (push), keeping the drawer draft local, and verify in `RecipesPage.test.tsx` that applying filters, choosing a sort, and clearing filters from the no-match state update the URL while drawer edits and resets do not
- [x] 2.2 Verify in `RecipesPage.test.tsx` that rendering with search parameters applies them, shows the applied count, pre-fills the drawer, and keeps a tag that no recipe has selectable with the no-match state

## 3. Returning to the overview

- [x] 3.1 Remember the last applied overview search in a session-level `RecipeOverviewSearchContext` provided by `SignedInContent` and verify with a focused test that it survives revalidation and starts empty for a new session
- [x] 3.2 Use the remembered search for "Zurück zu den Rezepten", saving or cancelling a new recipe, and post-delete navigation in `RecipeViewPage` and `RecipeEditorPage`, and verify with focused tests that these targets carry the remembered selections

## 4. Integration and documentation

- [x] 4.1 In a running app, verify that reload, a duplicated tab, browser back/forward, and returning from a recipe restore filters and sort, and that `/` stays parameter-free for the default overview
- [x] 4.2 Update README and AGENTS.md if conventions changed, then run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify they pass

## Workflow follow-up

- Archive the change on its feature branch before merging to `master`.
