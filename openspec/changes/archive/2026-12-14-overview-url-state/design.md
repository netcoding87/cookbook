# Design

## Context

See `proposal.md` for the motivation and `specs/recipe-management/spec.md` for
the behavior contract. `RecipesPage` keeps applied filters, the drawer draft,
and the sort order in `useState`. The overview route (`src/routes/_app.index.tsx`)
has no search parameters. The recipe view and editor navigate back to the
overview with a plain `to: '/'`. Each page creates its own `RecipeScope`
when it mounts, so scopes are not shared between the overview, recipe view, and
editor. `SignedInContent` is remounted per verified session (keyed by session
ID) and already holds session-level state such as the recipe draft ref
(`RecipeDraftContext`).

## Goals / Non-Goals

**Goals:**

- Make the overview URL the single source of truth for applied filters and
  sort order, using TanStack Router's typed search parameters.
- Keep the existing drawer interaction (draft, apply, cancel, reset) intact.
- Prepare a search schema that the recipe search change can extend with a
  search term.

**Non-Goals:**

- Persisting selections across reloads of non-overview pages, tabs, or
  sessions beyond what the URL itself carries.
- Server-side filtering or any change to synchronization; filtering stays
  client-side over the synchronized collection.
- Storing the open state of the drawer or the expanded state of long filter
  groups in the URL.

## Decisions

### Parameter shape

Use short, readable keys: `category`, `difficulty`, `tag` (arrays), `rating`
(single value), and `sort`. Arrays use TanStack Router's default JSON search
serialization, so `/?category=["pasta"]&sort=rating-desc` round-trips without a
custom serializer.

- Alternative: repeated keys (`?tag=a&tag=b`) would look cleaner but needs a
  custom `parseSearch`/`stringifySearch` for the whole router. Following the
  router's defaults is preferred per project conventions.

### Validation with tolerant parsing

Define the schema in the route's `validateSearch` with `zod`. Each field is
parsed independently and falls back to its default when invalid (unknown
category IDs, difficulties not in the domain list, ratings outside 1-5,
unknown sort values, wrong types). Tags accept any non-empty string, because
a valid tag might simply not exist in the current data yet. Unknown values
never raise a route error. The router then canonicalizes the URL to the
validated search with a history replace, which removes invalid values without
adding an entry; this standard behavior is kept rather than suppressed.

- Alternative: strict validation with an error page would turn stale or
  hand-edited links into failures for no user benefit.

### Defaults stay out of the URL

Write only non-default values: empty arrays, an empty rating, and
`title-asc` are omitted. This keeps `/` canonical for the default overview and
keeps the URL short. Apply TanStack Router's `stripSearchParams` search
middleware with the defaults rather than hand-pruning objects.

### URL as source of truth, draft stays local

`RecipesPage` reads applied filters and sort order with `Route.useSearch()`
(passed in as props or read via `getRouteApi`, so the component stays
testable) and writes them with `navigate({ search })`. The drawer draft stays
in `useState` and is copied from the URL state when the drawer opens, as
today. Applying, clearing, and choosing a sort order push a history entry, so
browser back restores the previous selection.

- Alternative: mirror URL into local state with effects. Two sources of truth
  invite drift; reading directly from the router avoids it.

### Returning to the overview

Remember the last applied overview search in a session-level ref provided by
`RecipeOverviewSearchContext` from `SignedInContent`, next to
`RecipeDraftContext` (in-memory, per tab). The overview updates it whenever its
search changes; "Zurück zu den Rezepten", saving or cancelling a new recipe,
and post-delete navigation use it as the target search. Because
`SignedInContent` is remounted for every verified session, selections never
cross into another user's session in the same tab.

- Alternative: keep it on the `RecipeScope`. Rejected after browser
  verification: every page mounts its own scope, so the recipe view never saw
  what the overview remembered.
- Alternative: pass the search along in history state from tile links. It
  must be forwarded through view, edit, and cancel flows and is lost on
  reload, whereas a session-held value needs one write and one read.
- Alternative: `history.back()`. It breaks when the recipe was opened directly
  or after an edit/save added entries.

### Privacy

Filter values, including tag names, become part of the overview URL and thus
browser history and, on full page loads, server access logs. They contain no
tokens or credentials, and the overview only ever shows the current user's own
recipes, so a copied link discloses nothing beyond the parameter values
themselves. The overview route itself is not cached (authenticated shapes keep
their no-store handling).

## Risks / Trade-offs

- [JSON-encoded arrays make URLs less readable] → Acceptable for links that are
  mostly copied, not typed; a custom serializer can be added later without
  changing the spec.
- [Category IDs in URLs couple links to category IDs] → Category IDs are
  stable, predefined values; unknown ones are ignored.
- [Last-overview memory is lost on full reload of a recipe page] → Falls back
  to the default overview, which the spec allows.
- [Many history entries from repeated sort changes] → Matches user intent for
  back/forward; typing-driven updates (search) will use `replace` in the
  search change.

## Migration Plan

No data migration. Existing `/` links keep working as the default overview.
Rollback reverts to component-local state; URLs with parameters would then be
ignored.
