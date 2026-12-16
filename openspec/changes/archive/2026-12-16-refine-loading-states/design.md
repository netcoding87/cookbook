# Design

## Context

See proposal.md - Why. The shared spinner `Loading` lives in
`src/components/auth/Loading.tsx`, renders a Chakra `Spinner` in a centered
flex box with `role="status"` and a visually hidden generic "Wird geladen …".
Text-only loading states exist in `RecipesPage`, `RecipeEditorPage`,
`RecipeViewPage` (two places), `SharedRecipePage`, `AboutPage` (two places)
and the `Suspense` fallback of `PreparationEditor`. Chakra UI v3 provides
`Skeleton`, which already honours reduced motion through its animation
tokens, and `Spinner`.

## Goals / Non-Goals

**Goals:**

- One spinner component for page waits, with a specific accessible label.
- Skeleton tiles for the overview that match the real tile layout.
- Unchanged behaviour of when loading states appear (see the specs of
  `share-recipe-scope-per-session` for when the overview loads at all).

**Non-Goals:**

- A full form skeleton for the recipe editor.
- Delaying spinners to avoid short flashes.
- Changing button loading states.

## Decisions

### Move and extend `Loading`

Move `Loading` to `src/components/Loading.tsx` because recipe pages, the
about page, and the public shared recipe page use it, not only auth. Add an
optional `label` (default "Wird geladen …") rendered as visually hidden text
inside the `role="status"` container. Page states pass a specific label such
as "Rezept wird geladen …", so screen reader output and existing test queries
by text keep their meaning. Keep `fullPage` for the session check.

Alternative: keep the file in `auth/` and import it from elsewhere. Rejected
because a public page would depend on the auth folder.

### Overview skeleton tiles

Add `RecipeTileSkeleton` next to `RecipesPage`. It reproduces the tile frame
(border, padding, rounded corners), an image area of the same height as the
real image (`h="40"`), a title line, and a shorter category line, using
Chakra `Skeleton`/`SkeletonText`. The overview renders six of them inside the
same `SimpleGrid` columns (1/2/3) while `isLoading && !syncFailed`, so the
placeholders line up with the real grid (3x2 on wide, 2x3 on medium screens).

The grid wrapper gets `role="status"` with a visually hidden "Rezepte werden
geladen …"; the skeleton tiles are `aria-hidden`. The list element is not
used for placeholders so the recipe list never contains fake list items.

The toolbar stays visible; "Rezept anlegen" stays disabled through the
existing `createDisabled`. Search, filter and sort remain usable because they
only affect client-side presentation.

### Inline section spinner

For the dependency inventory, render an `HStack` with `Spinner size="sm"` and
the existing status text inside one `role="status"` element. The text stays
visible because a section-level wait inside a readable page benefits from a
visible explanation.

### Preparation editor placeholder

Replace the `Suspense` fallback with a `Skeleton` of the editor's height
inside a `role="status"` container labelled "Zubereitungseditor wird
geladen …". Use the editor's configured minimum height (240px, toolbar included) so the form does not
shift when Jodit mounts.

### Reading view keeps its back action

The two text states in `RecipeViewPage` keep the "Zurück zu den Rezepten"
button and replace only the text with `Loading` labelled "Rezept wird
geladen …".

## Risks / Trade-offs

- [Spinner or skeleton flashes for very fast loads] -> Accepted; the
  previous text flashed the same way, and the shared scope already removed
  the frequent overview loads.
- [Tests query old visible texts] -> The specific labels stay in the DOM as
  visually hidden status text, so queries by text keep working; assertions
  of visibility are adjusted where needed.

## Migration Plan

Client-only presentation change; ships with the next image. Rollback by
reverting.
