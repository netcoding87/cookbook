# Design

## Context

See `proposal.md` for the motivation and `specs/recipe-management/spec.md` for
the behavior contract. The existing recipe collection already exposes title,
category, rating, difficulty, tags, and a `hasImage` flag. Recipe categories
are defined centrally with parent-child relationships, and private recipe
images are served by an authenticated endpoint.

## Goals / Non-Goals

**Goals:**

- Reuse the current recipe data and private image delivery path.
- Keep view selection and filters local to the mounted list.
- Keep the two layouts and their metadata consistent.

**Non-Goals:**

- Persist view preferences or filter selections.
- Change recipe storage, synchronization, or image APIs.
- Add new dependencies or expose recipe images publicly.

## Decisions

- Use the tile view as the initial local view state and provide an accessible
  control to switch between tiles and a compact list. Leaving and reopening
  the list resets the view and all filters.
- Derive display labels and category ancestry from the existing recipe
  options. A parent-category filter matches recipes in that category and its
  descendants; other active filters remain conjunctive.
- Derive tag filter options from the signed-in user's loaded recipes, avoiding
  any new source of cross-user tag data. Require all selected tags to match.
- Filter the current recipe collection in memory. Treat an unset rating as
  unmatched when a minimum rating is active, and include a recipe whose
  rating equals or exceeds the selected threshold.
- Render the existing authenticated image URL when `hasImage` is true and a
  neutral placeholder otherwise. Load card images lazily to limit unnecessary
  image requests for large collections.
- Reuse the existing Chakra UI component patterns; no schema, persistence,
  route, or dependency changes are needed.

## Risks / Trade-offs

- **Image requests can grow with the number of visible recipes** → Use lazy
  loading and retain the existing authenticated image endpoint.
- **Tile cards use more vertical space than the current plain list** → Keep a
  compact list view available and make the view control easy to reach.
- **Parent-category matching may include more recipes than an exact match** →
  Make descendant inclusion explicit in the filter behavior and tests.

## Migration Plan

No data migration or API rollout is required. The change is confined to the
recipe-list presentation and its client-side filtering behavior; reverting
the UI change does not affect stored recipes.
