# Design

## Context

See `proposal.md` for the motivation and `specs/recipe-management/spec.md`
for the behavior contract. The recipe overview currently holds applied filters
in local state and calculates visible recipes and the filter count directly
from them. Categories are predefined; available tags come from synchronized
recipes.

## Goals / Non-Goals

**Goals:**

- Separate temporary drawer selections from applied overview filters.
- Keep actions accessible while filter lists grow.
- Preserve existing category, difficulty, rating, and tag matching semantics.

**Non-Goals:**

- Persist filter selections across visits or change recipe synchronization.
- Introduce new filter types or change sorting.

## Decisions

- Use Chakra UI's accessible Drawer with a right-side placement and a full-screen
  size on narrow displays. A scrollable body and a separate footer keep the
  actions visible; the grouped controls use vertical stacks and separators.
  This avoids a custom overlay or scrolling the actions out of reach.
- Initialize a draft from the applied filters on each open. Editing and the
  drawer reset update only the draft; applying replaces all applied selections
  together and closes the drawer. Every other dismissal discards the draft.
  The existing no-results reset still clears applied filters immediately.
  Updating applied state on each selection would violate the confirmation flow.
- Show the first five category or tag options plus any selected options beyond
  that limit in their existing order. Offer expansion when the underlying group
  has more than five options, and keep selected options visible when collapsing.
  This bounds ordinary list length without concealing active choices; lists with
  many selections can still grow, so the body remains scrollable.
- Preserve the filter count as a count of applied selections, not draft
  selections. The existing matching logic remains based on applied state.

## Risks / Trade-offs

- Selected tags can disappear from the available options when synchronized
  recipes change. Do not silently drop selected draft or applied filters;
  preserve their state and make selected tags accessible for deselection.
- Mobile viewport and safe-area constraints can obscure footer actions.
  Verify the drawer and its scrolling behavior at narrow viewport sizes.
- Drawer dismissal must not accidentally apply the draft. Cover cancel,
  close-button, Escape, and backdrop paths as well as apply in focused tests.

## Migration Plan

No persistent data migration is needed. Deploy the UI change normally; reverting
it restores the previous interaction without changing stored recipes.
