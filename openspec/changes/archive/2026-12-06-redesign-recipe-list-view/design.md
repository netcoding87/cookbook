# Design

## Context

See `proposal.md` for motivation and
`specs/recipe-management/spec.md` for the required list-view behavior. The
recipe page already has star icons, difficulty labels, and color palettes for
tile rendering; list view currently renders labeled metadata text.

## Goals / Non-Goals

**Goals:**

- Reuse the existing metadata presentation and accessible rating semantics.
- Keep the list's responsive row layout, image, title, and action placement.

**Non-Goals:**

- Change tile rendering, filtering, sorting, or recipe data.
- Add dependencies or persist the selected view.

## Decisions

- Replace the list's labeled metadata lines with two rows: the title with
  right-aligned rating stars, then category text with a right-aligned
  difficulty badge.
- Allow both metadata rows to wrap on narrow screens. Keep the title itself
  on one line and truncate it with an ellipsis when space is limited.
- Move the horizontal edit/delete action row below the metadata and separate
  it with additional top spacing. This keeps the actions accessible without
  reducing the width available to the recipe details.
- Omit unset rating and difficulty metadata, while retaining the existing
  "Keine Kategorie" fallback.
- Reuse the existing star icons, difficulty labels, and green/yellow/red
  palettes. Give the list rating stars an accessible label, and render them
  inline rather than as an image overlay.
- Keep image sizing and placement, responsive row direction, and the
  side-by-side arrangement of edit and delete buttons.

## Risks / Trade-offs

- [Stars are less explicit than numeric text] -> Provide an accessible rating
  label that states the rating out of five.
