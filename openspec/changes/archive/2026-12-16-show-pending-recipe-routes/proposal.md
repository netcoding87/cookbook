# Proposal

## Why

On a slow connection, choosing "Bearbeiten" in the recipe reading view changes
the URL right away, but the reading view stays on screen for several seconds
before the editor's spinner and then the form appear. The reading view is not
waiting for a request. TanStack Start splits every route into its own lazily
loaded chunk (`autoCodeSplitting` is on by default). The router keeps the
previous page rendered while it fetches the next route's chunk, and the recipe
routes define no pending UI. The user sees a stale page under a new URL and
cannot tell whether the click did anything. Opening a recipe from the overview
and opening `/new` (which also waits for its photo-import availability loader)
have the same gap.

## What Changes

- Show the shared page spinner as soon as a signed-in recipe page (reading
  view, editor, new recipe) is still being prepared after navigation, instead
  of keeping the previous page visible under the new URL.
- Use one short delay and a minimum display time for route pending states, so
  fast navigations show no spinner and slow ones show it without flicker.
- Preload the code of likely next routes (on link intent, and the editor as
  soon as a recipe's reading view is shown), so the common transition usually
  needs no wait at all.
- Keep the existing in-page loading states, such as the editor spinner while
  the recipe itself is loaded. The route pending spinner hands over to them
  with the same appearance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `loading-presentation`: adds a requirement that a navigation waiting for the
  next page shows the page spinner instead of the previous page, without
  flashing a spinner on fast navigations.

## Impact

- Routes `src/routes/_app.$id.index.tsx`, `src/routes/_app.$id.edit.tsx`, and
  `src/routes/_app.new.tsx` gain pending components.
- `src/router.ts` gains router-wide preload and pending timing defaults from
  the new `src/lib/router-navigation.ts`. These
  also apply to the routes that already define pending components (`_app`,
  overview, settings, about).
- `src/components/recipes/RecipeViewPage.tsx` preloads the edit route.
- No API, data, synchronization, or dependency changes. The service worker
  still precaches build assets only, so preloading fetches static chunks and
  no authenticated data.
