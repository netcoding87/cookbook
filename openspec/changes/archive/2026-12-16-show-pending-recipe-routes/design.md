# Design

## Context

See proposal.md for the reported behavior. Findings from the code:

- `RecipeViewPage` does not block navigation. Its requests (`loadRecipe`
  before the first sync, `getRecipeShare` in `RecipeSharingControls`) run in
  effects and are ignored after unmount.
- TanStack Start enables `autoCodeSplitting` by default
  (`@tanstack/start-plugin-core` schema). Each route's `component` becomes a
  lazily imported chunk. The edit route's chunk pulls in `RecipeForm`,
  dnd-kit, the ingredient table and the import sections. In development, Vite
  serves every module separately, so the wait is even longer there.
- During navigation, the router updates the URL, then loads the target
  route's lazy chunk and loaders. It keeps the previous matches rendered until
  the route's `pendingMs` (default `defaultPendingMs` = 1000 ms) passes. Only
  then does it render a `pendingComponent`. `/_app/$id/`, `/_app/$id/edit`
  and `/_app/new` define none, and the router has no
  `defaultPendingComponent`, so the previous page stays visible for the whole
  chunk download. `/_app/new` also waits for its
  `getPhotoImportAvailability()` server function loader.
- The default code split groupings are `component`, `errorComponent` and
  `notFoundComponent`. `pendingComponent` is not split, so a route's pending
  UI ships with the eagerly loaded route definition and appears without a
  network wait.
- The router sets no `defaultPreload`, so route code is never fetched ahead of
  a click.

## Goals / Non-Goals

**Goals:**

- Replace the stale page under a new URL with the shared `Loading` spinner
  for the signed-in recipe routes.
- Make the common "open recipe → Bearbeiten" path usually wait for no code at
  all.
- Use library features (`pendingComponent`, pending timing defaults, link
  preloading) and no custom transition state.

**Non-Goals:**

- Changing how the editor loads the recipe itself (`scope.loadRecipe`) or its
  existing in-page spinner.
- Disabling or regrouping code splitting.
- Pending UI for routes outside the signed-in shell (`/share/$token`, auth
  pages).
- A global navigation progress bar.

## Decisions

### 1. Route-level pending components with specific labels

Add `pendingComponent` to the three routes, each rendering `Loading` with a
label that names what loads:

- `/_app/$id/` and `/_app/$id/edit`: "Rezept wird geladen …". This is the
  same label and appearance as the editor's own spinner while
  `loadRecipe` runs, so route pending and recipe loading look like one
  continuous state.
- `/_app/new`: "Rezeptformular wird geladen …".

The pending component renders inside `_app`'s outlet, so the signed-in
header stays visible.

Alternative: a router-wide `defaultPendingComponent`. Rejected for now. It
cannot name what is loading, which the loading-presentation spec requires,
and it would also apply to routes outside the shell.

### 2. Shorter router-wide pending delay

Set `defaultPendingMs: 200` in `src/lib/router-navigation.ts`, which
`getRouter()` in `src/router.ts` spreads into its options. The separate module
lets tests build a small router with the same options without importing the
generated route tree. Keep the library's default
`defaultPendingMinMs` (500 ms). Fast navigations under 200 ms show no
spinner. Slower ones replace the previous page almost immediately and avoid
flicker through the minimum display time. A router-wide value keeps the
existing pending components (`_app`, overview, settings, about) consistent
with the new ones.

Alternative: `pendingMs: 0` per route. Rejected. It would flash a spinner for
at least 500 ms even on fast navigations that only need a microtask.

### 3. Preload route code ahead of navigation

- Set `defaultPreload: 'intent'`, so links preload their target route on
  hover, focus or touch start. This covers recipe tiles, "Neues Rezept" and
  header links.
- Set `preload="render"` on the "Bearbeiten" link in `RecipeViewPage`, so the
  editor's chunk loads while the user reads the recipe. This matters on touch
  devices, where intent fires only shortly before the click.

The only preloaded loader is `/new`'s `getPhotoImportAvailability()`. It
returns a non-sensitive configuration flag and uses the router's normal
preload cache. No recipe data is fetched by preloading. Recipes keep coming
from the session's synchronized scope.

Alternative: call `router.preloadRoute` from an effect in `RecipeViewPage`.
Rejected, because the `Link` `preload` prop is the library's standard way to
do this.

### 4. Verification

- Co-located Vitest tests:
  - The three routes' pending components render a `role="status"` with
    their label.
  - The router options set `defaultPendingMs` and `defaultPreload` as
    decided.
  - The edit link in `RecipeViewPage` is rendered with render preloading.
- A behavioral test on a small router that combines these options with a lazy
  route component that never resolves. It shows that the previous page is
  replaced by the pending spinner after the delay and is not kept.
- A headless browser check against a throwaway local stack with throttled
  network, following the project's self-verification practice. It reproduces
  the bug on `master` and confirms the fix: open a recipe, choose "Bearbeiten"
  immediately, and expect no reading view under `/…/edit`.

## Risks / Trade-offs

- [Intent preloading fetches chunks the user may not open] → Chunks are
  static, precached by the service worker after the first visit anyway, and
  small compared with images.
- [A 200 ms delay still keeps the previous page visible briefly] → This is
  intended to avoid flashing on fast networks, and it is far below the
  current 1000 ms plus chunk time. The value is easy to adjust.
- [`preload="render"` on the edit link during a sync failure] → Preloading
  only fetches code. The link stays blocked as before, so mutations remain
  impossible.
- [Router-wide timing also changes the overview, settings and about pending
  states] → These show their spinner sooner. That is consistent with the new
  requirement and harmless.

## Migration Plan

None. The change is client-only and ships with the next image. Rollback is a
revert.
