# Design

## Context

Closing actions are laid out ad hoc at each call site with `Stack`, `HStack`,
`Dialog.Footer`, or `Drawer.Footer` props (`justify`, `alignSelf`,
`direction`, `width`). Some sites already follow the target behavior
(`RecipeImport`, `RecipePhotoImport` use `column-reverse` on narrow displays
and `flex-end` on wide displays); others are left-aligned (`RecipeForm`),
right-aligned but narrow on mobile (`PasswordSettings`, the account deletion
dialog), or stretched by their parent `Stack` (auth pages). See proposal.md
for motivation and `specs/action-placement/spec.md` for the required
behavior.

## Goals / Non-Goals

**Goals:**

- Define closing-action placement once and reuse it at every call site.
- Keep the DOM order equal to the visual reading order on wide displays, so
  keyboard focus moves from secondary to primary there.

**Non-Goals:**

- Changing button variants, colors, sizes, or labels.
- Sticky or floating action bars for long forms.
- Changing the recipe reading view header, `ErrorState`, the shared recipe
  call to action, or the overview toolbar ("Rezept anlegen", sort, filter).

## Decisions

### A shared `FormActions` component

Add `src/components/FormActions.tsx`, a thin wrapper around Chakra's `Stack`
that renders its children as closing actions:

- `direction={{ base: 'column-reverse', md: 'row' }}`,
  `justify="flex-end"`, `gap={2}`, and children stretched to full width
  below `md` (`alignItems={{ base: 'stretch', md: 'center' }}`).
- Children are passed in reading order for wide displays (secondary first,
  primary last); `column-reverse` puts the primary on top on narrow displays.
- A `stacked` prop forces the narrow layout on all sizes for auth cards.
- An optional `auxiliary` slot renders one leading action before the
  closing group: at the start of the row with `me="auto"` on wide displays,
  and full width above the stacked closing group on narrow displays, for the
  avatar editor's "Anderes Bild auswählen". The outer layout is a plain
  column below `md`, so the auxiliary action stays first in both visual and
  DOM order.

It is used inside `Dialog.Footer` and `Drawer.Footer` as well (the footer
keeps padding and borders; `FormActions` takes `width="full"`).

Alternatives considered:

- **Chakra `ButtonGroup` or a theme recipe for footers**: `ButtonGroup`
  shares button styling but does not handle responsive direction and
  stretching; a slot recipe override for `Dialog.Footer` would not cover
  page forms and sections. A small layout component covers all contexts.
- **Only an `AGENTS.md` convention with inline props**: cheapest, but the
  current drift shows that repeated inline props diverge.

### Breakpoint `md`

Switch between narrow and wide layouts at `md`, matching the existing
import dialogs, `ErrorState` action stacks, and the recipe view header.
The account deletion dialog's `sm` breakpoint is aligned to `md`.

### Focus and order with `column-reverse`

On narrow displays `column-reverse` makes the visual order (primary on top)
differ from the DOM and tab order (secondary first). This is accepted:
dialogs already set initial focus explicitly (cancel for destructive
dialogs), and the wide-display reading order is the more common keyboard
context. Reordering children per breakpoint would need duplicated markup
or JavaScript media queries.

### Classification of current sites

| Site | Role | Change |
| --- | --- | --- |
| `RecipeForm` save/cancel | closing | move right, reverse order |
| `RecipeForm` image change/remove, conflict reload | contextual | none |
| `RecipeImport`, `RecipePhotoImport` | closing | adopt component |
| Recipe deletion dialog | closing | full width on narrow |
| Account deletion dialog | closing | full width, primary on top |
| Account deletion trigger | closing (section) | full width on narrow |
| `PasswordSettings` submit | closing | full width on narrow |
| Avatar editor footer | closing + auxiliary | adopt component |
| `AvatarSettings` remove | contextual | start-aligned, natural width |
| Filter drawer footer | closing | full width stacked on narrow |
| Post-deletion "Zur Anmeldung" | closing | full width on narrow |
| Auth cards (sign-in, recovery, reset, verification) | closing, stacked | adopt `stacked`, verification order fixed |
| `SharedRecipePage` "Zu meinen Rezepten hinzufügen" | exception (page call to action) | none, stays centered |
| About "Abhängigkeiten anzeigen", "Ältere Änderungen anzeigen" | contextual | start-aligned, natural width |
| `ErrorState` actions, recipe view header, alert retries | exception / contextual | none |

## Risks / Trade-offs

- [Muscle memory: the recipe form's save button moves from left to right]
  → Accepted as the cost of consistency; the button keeps its label and
  primary styling.
- [Tests may locate buttons by order or rely on layout props] → Tests query
  by role and name; update any order-dependent assertions.
- [Full-width buttons in dialogs make short dialogs taller on narrow
  displays] → Accepted; matches the already shipped import dialogs.
