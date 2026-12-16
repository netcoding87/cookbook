# Design

## Context

`RecipeImport.tsx` renders the import entries as one muted `Text` containing
two Chakra `Link`s, each wrapping a native `button`. They open the link and
photo dialogs and are disabled while an import runs. The `action-placement`
capability treats actions within content as contextual: start-aligned at
natural width. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- Import entries that read as actions, do not wrap mid-phrase, and fit on one
  line on a 390px wide display.
- One layout for all display sizes.

**Non-Goals:**

- Changing the link or photo dialogs, including the photo dialog's two
  actions.
- Changing when the entries are shown or disabled.

## Decisions

### Small outline buttons below the question

Render the question as its own muted line and below it a wrapping row of
`size="xs"` or `size="sm"` outline buttons with a leading icon (`LuLink`,
`LuCamera`). The row is start-aligned with natural-width buttons, matching the
contextual action rule, and keeps the same layout from `base` upward.

Alternatives considered:

- A single "Importieren" menu button: most compact, but hides the photo
  import behind an extra step.
- Keeping the inline links with a forced line break: least effort, but the
  links remain small text targets that do not look like actions.
- Full-width or grid buttons on mobile: would contradict the contextual
  action rule from `action-placement`.

### Short visible labels, full accessible names

The visible labels are "Aus Link" and "Aus Foto" so both buttons fit on one
narrow line; the question above supplies the context. Each button keeps the
full name ("Aus Link importieren", "Aus Foto importieren") through
`aria-label`, which contains the visible label as required for speech input.
Existing tests and the photo test helper keep finding the buttons by these
names.

### Keep the existing disabled state

The buttons stay disabled while an import is running and keep their current
`aria-haspopup="dialog"` and click handlers; synchronization failures continue
to be reported inside the dialogs.

## Risks / Trade-offs

- [The buttons draw more attention than the discreet links] → Use the outline
  variant at a small size and keep the question muted so the form stays the
  focus.
- [Short labels are less descriptive on their own] → The question directly
  above provides the context, and the accessible names stay complete.
