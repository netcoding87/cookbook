# Tasks

## 1. Matching

- [x] 1.1 Add a pure recipe search helper in `src/lib/` that normalizes case and diacritics, splits the query into words, and matches every word against title, subtitle, tags, and ingredient names; verify with co-located Vitest tests covering multiple words across fields, "kase"/"KÄSE" vs "Käse", blank queries, and non-matches in preparation, source, amounts, and units

## 2. URL parameter

- [x] 2.1 Extend the overview search schema from `overview-url-state` with `q` (trimmed, max 100 characters, stripped when blank) and verify with schema tests that blank, long, and non-string values are handled without errors

## 3. Overview UI

- [x] 3.1 Add the "Rezepte durchsuchen" field with search icon and clear action to the overview toolbar (own row on narrow displays), writing `q` with history replace and resyncing from the URL; verify in `RecipesPage.test.tsx` that typing narrows recipes, combines with filters and sort, does not change the filter count, and that clearing keeps filters and sort
- [x] 3.2 Extend the no-match state to searches with an action that resets search and filters while keeping the sort order; verify in `RecipesPage.test.tsx`
- [x] 3.3 Verify in `RecipesPage.test.tsx` that rendering with `q` pre-fills the field and that search works on stale recipes during a synchronization failure

## 4. Integration and documentation

- [x] 4.1 In a running app, verify typing does not add history entries, reload and duplicated tabs keep the search, returning from a recipe restores it, and the mobile layout shows search and "Rezept anlegen" in one row above sort and filter
- [x] 4.2 Update README if user-facing features are listed there, then run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify they pass

## Workflow follow-up

- Implement and archive `overview-url-state` before starting this change.
- Archive this change on its feature branch before merging to `master`.
