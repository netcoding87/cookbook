# Design

## Context

`RecipeImport.tsx` renders the import entries as one muted `Text` containing
the question and two Chakra `Link`s, each wrapping a native `button`, joined
by "oder". They open the link and photo dialogs and are disabled while an
import runs. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- A balanced two-line layout on narrow displays and the existing single line
  on wide displays.
- No line break within an import link.

**Non-Goals:**

- Changing the visual weight, wording, or behavior of the entries or dialogs.

## Decisions

### Responsive question span

Wrap the question in a Chakra `Span` that is `display: block` below `md` and
`inline` from `md`. Below `md` the links therefore start on a new line; from
`md` the sentence stays on one line as before. The `md` breakpoint matches the
one used by `action-placement`.

### Keep each link together

Give each link `whiteSpace="nowrap"`. At 390px both links with "oder" need
about 305px of roughly 318px available, so they fit on one line; with larger
text the remaining wrap point is the space around "oder".

Alternatives considered:

- Small outline buttons below the question: implemented first and rejected
  after review because they drew too much attention compared with the
  discreet links.
- The two-line layout on all display sizes: unnecessary on wide displays,
  where the single line already reads well.
- A dot separator instead of "oder": more horizontal room, but changes the
  wording without need.

## Risks / Trade-offs

- [The second line is close to the available width at 390px] → The links
  never break internally; with enlarged text the photo link moves to a third
  line as a whole.
