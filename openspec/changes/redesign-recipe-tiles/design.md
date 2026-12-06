# Design

## Context

See `proposal.md` for the motivation and
`specs/recipe-management/spec.md` for the behavior contract. The recipe card
currently shares most of its content between tile and list views. Recipe
ratings, difficulties, and categories are optional, and recipes without a
saved image use a neutral placeholder.

## Goals / Non-Goals

**Goals:**

- Apply the new visual hierarchy only to tile view.
- Keep tile metadata readable and compact at narrow card widths.
- Preserve the current list layout and all recipe actions.

**Non-Goals:**

- Change recipe data, APIs, filtering, or sorting.
- Add dependencies or persist view preferences.

## Decisions

- Keep the tile and list presentations conditional within the existing recipe
  list rather than changing the shared metadata layout for both views. This
  preserves list-view behavior; a separate component is unnecessary for this
  focused presentation change.
- Render the title and optional difficulty badge in one flexible row. Allow the
  title to shrink and truncate on a single line, while keeping the badge from
  shrinking or wrapping.
- Place the category close below that row using smaller, lighter text. Omit the
  difficulty badge and rating when those optional values are unset; do not show
  field labels in tile metadata.
- Render the rating as five stars at the bottom-right of the image area, with
  filled stars indicating its value. Use the same position over the neutral
  placeholder when no saved image is available. Keep the stars legible against
  either background.
- Use the subtle badge variant for the optional difficulty label.
- Set the difficulty badge palette to green for easy, yellow for medium, and
  red for hard. Add spacing above the tile action row so it is distinct from
  the category.
- Render the edit and delete actions in a row below the tile content, with
  equal widths. Retain their existing labels and behavior.

## Risks / Trade-offs

- **A long title may leave little room beside the difficulty badge** → Keep
  the title to one line, truncate it, and prevent the badge from shrinking.
- **Rating stars may be hard to read over some recipe images** → Use a
  contrasting treatment for the overlay.
- **Tile-specific content can diverge from list content** → Keep the existing
  list presentation intact and cover both views in focused tests.

## Migration Plan

No data migration or deployment sequencing is needed. The change is limited
to client-side presentation and can be reverted without affecting stored
recipes.
