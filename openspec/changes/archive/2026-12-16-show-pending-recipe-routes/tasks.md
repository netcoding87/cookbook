# Tasks

## 1. Reproduce

- [x] 1.1 Reproduce the bug on the unchanged code in a headless browser against a throwaway local stack with throttled network: open a recipe from the overview, choose "Bearbeiten" right away, and verify with a screenshot that the reading view stays visible under the `/…/edit` URL while the edit route's chunk loads

## 2. Pending pages for recipe routes

- [x] 2.1 Add a `pendingComponent` rendering `Loading` with label "Rezept wird geladen …" to `/_app/$id/` and `/_app/$id/edit`, and with label "Rezeptformular wird geladen …" to `/_app/new`; verify with co-located route tests that each pending component renders a `role="status"` with its label
- [x] 2.2 Set `defaultPendingMs: 200` in `src/lib/router-navigation.ts`, used by `src/router.ts`, keeping the default minimum display time; verify with a `src/lib/router-navigation.test.tsx` test of the router options and a behavioral test on a small router with a never-resolving lazy route component: the previous page disappears and the pending spinner appears after the delay, and a route that resolves within the delay shows no spinner

## 3. Preloading

- [x] 3.1 Set `defaultPreload: 'intent'` in `src/lib/router-navigation.ts` and verify it in the router options test
- [x] 3.2 Set `preload="render"` on the "Bearbeiten" link in `RecipeViewPage` (props sorted alphabetically) and verify with a test that rendering the reading view requests a preload of the edit route, also during a synchronization failure, while the link stays blocked

## 4. Integration and documentation

- [x] 4.1 Add the route pending convention to `AGENTS.md` (signed-in routes that load code or data define a labelled `Loading` pending component; router-wide pending delay and intent preloading) and verify it matches the implementation
- [x] 4.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build` and verify all pass
- [x] 4.3 Repeat the headless browser check from 1.1 with throttled network and verify with screenshots that choosing "Bearbeiten" shows either the spinner or the form, never the reading view, under `/…/edit`; that opening a recipe from the overview and opening `/new` show a spinner instead of the previous page; and that fast unthrottled navigation shows no spinner flash

## Workflow follow-up

- Archive the change on the feature branch after implementation and review, before merging to `master`.
