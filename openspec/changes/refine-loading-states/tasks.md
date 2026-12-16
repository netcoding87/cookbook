# Tasks

## 1. Shared spinner

- [ ] 1.1 Move `Loading` to `src/components/Loading.tsx`, add an optional `label` for the visually hidden status text, update all imports, and verify with a co-located test that the status uses the given label and defaults to "Wird geladen …"

## 2. Overview skeleton

- [ ] 2.1 Add `RecipeTileSkeleton` and render six of them in the overview grid during the first synchronization instead of "Rezepte werden geladen …"; verify with tests that the toolbar stays visible, a status "Rezepte werden geladen …" exists, placeholders are not list items, no empty state is shown, and placeholders give way to recipes, the empty state, or the synchronization error

## 3. Page and section loading states

- [ ] 3.1 Replace the text in `RecipeEditorPage` with `Loading` labelled "Rezept wird geladen …" and verify with a test that a status spinner and no form are shown while the recipe loads
- [ ] 3.2 Replace both texts in `RecipeViewPage` with `Loading` below the back action and verify with tests that the back link and a status "Rezept wird geladen …" are shown before the first synchronization
- [ ] 3.3 Replace the text in `SharedRecipePage` with `Loading` and verify with a test that a status "Rezept wird geladen …" is shown while the shared recipe loads
- [ ] 3.4 Show `Loading` for the about page's transparency data and an inline small spinner with status text for the dependency inventory; verify with tests for both states
- [ ] 3.5 Replace the `PreparationEditor` suspense fallback with an editor-sized skeleton in a labelled status and verify with a test that no plain text fallback is rendered

## 4. Integration and documentation

- [ ] 4.1 Add the loading presentation convention to `AGENTS.md` (centered spinner for pages, inline spinner for sections, skeletons for the overview and lazy fields, buttons unchanged) and verify it matches the implementation
- [ ] 4.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build` and verify all pass
- [ ] 4.3 Verify in a headless browser against a throwaway local stack that the overview shows skeleton tiles before the first synchronization and the editor and shared page show a spinner while loading, with screenshots

## Workflow follow-up

- Archive the change on the feature branch after implementation and review, before merging to `master`.
