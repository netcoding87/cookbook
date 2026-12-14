# Proposal

## Why

Recipe overview filters and sorting live only in component state, so they are
lost when a user opens a recipe and returns, reloads the page, or opens the
overview in a new tab, and a filtered view cannot be bookmarked or copied.
Moving this state into the URL now also gives the upcoming recipe search a
place to keep its term without introducing state that would later be replaced.

## What Changes

- Represent applied category, difficulty, minimum-rating, and tag filters and
  the selected sort order as search parameters of the overview URL.
- Restore the overview from those parameters on load, reload, bookmark, new
  tab, and browser back/forward navigation.
- Keep default values out of the URL so the unfiltered, default-sorted overview
  stays at `/`.
- Ignore invalid or unknown parameter values instead of failing; keep tags the
  user does not currently have and show the existing no-match state.
- Keep drawer edits as local drafts; only applying, clearing, or resetting
  filters and choosing a sort order update the URL, each as a new history entry.
- Return users to the overview with the selections they came from when they
  use "Zurück zu den Rezepten" or delete a recipe, instead of resetting them.
- **BREAKING** (behavior): filters are retained when leaving and returning to
  the overview, replacing the current rule that they are not retained.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: The overview's filter and sort selections are kept in
  its URL and retained when navigating away and back.

## Impact

- `src/routes/_app.index.tsx`: search parameter validation for the overview.
- `src/components/recipes/RecipesPage.tsx` and its tests: read applied filters
  and sort order from the URL and write changes back through navigation.
- `src/components/recipes/RecipeViewPage.tsx` and
  `src/components/recipes/RecipeEditorPage.tsx`: navigation back to the
  overview restores the previous selections.
- `src/components/auth/SignedInContent.tsx` and a new
  `RecipeOverviewSearchContext`: remember the last overview selections for the
  current session.
- `openspec/specs/recipe-management/spec.md`.
- No schema, API, synchronization, or dependency changes; `zod` and TanStack
  Router are already in use.
