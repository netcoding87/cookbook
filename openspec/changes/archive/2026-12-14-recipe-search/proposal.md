# Proposal

## Why

Users can narrow the recipe overview only by predefined filters, so finding a
recipe by a remembered word or by an ingredient on hand means scrolling the
whole collection. The legacy application offered a text search; the rebuilt
overview still lacks one.

## What Changes

- Add a search field to the recipe overview toolbar, next to sorting and
  filters, that narrows the displayed recipes while the user types.
- Match a recipe when every entered word occurs in its title, subtitle, tags,
  or ingredient names; preparation text is not searched.
- Ignore letter case and diacritics, so "kase" finds "Käse".
- Combine the search with the existing filters and sort order.
- Keep the search term in the overview URL as `q`, building on the
  overview URL state change, without creating a history entry per keystroke.
- Extend the no-match state so it covers searches and resets both search and
  filters.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Adds searching the recipe overview by words and extends
  the no-match empty state to searches.

## Impact

- Depends on `overview-url-state`, which must be implemented first; this change
  extends its overview search schema.
- `src/routes/_app.index.tsx`: adds `q` to the overview search schema.
- `src/components/recipes/RecipesPage.tsx` and its tests: search field and
  matching in the visible-recipe predicate.
- New pure matching helper with co-located tests under `src/lib/`.
- `openspec/specs/recipe-management/spec.md`.
- No server, API, schema, synchronization, or dependency changes; the search
  runs over the already synchronized collection of the verified session.
