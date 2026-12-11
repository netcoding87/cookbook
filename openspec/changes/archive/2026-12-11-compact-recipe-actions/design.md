# Design

## Context

`RecipeViewPage` renders the action bar as a responsive `Stack`: on wide
screens it is moved to the top (`order: -1`) with the back action on the left
and print, edit, and delete buttons on the right; on narrow screens it sits
below the sharing controls with a `Separator` (`hideFrom="md"`) between the
back action and the stacked action buttons. The sharing section already has its
own separator above it. Delete is a `Dialog.Trigger` button with an
`alertdialog`, a focused cancel action, and a guard that keeps the dialog open
while deletion is in progress. During a synchronization failure, edit is an
`aria-disabled` link and delete is disabled; print remains available.

The project already uses Chakra UI v3 `Menu` (account menu in
`SignedInContent`) and `react-icons/lu` icons. Reading-view behavior, including
print, delete, the narrow-screen separator, and sync-failure blocking, is
covered in `RecipesPage.test.tsx`.

## Goals / Non-Goals

**Goals:**

- One split menu button following the Chakra "split menu" pattern on all screen
  widths.
- Preserve the delete confirmation behavior, sync-failure blocking, and print
  styles.

**Non-Goals:**

- Changing the sharing controls, the shared-recipe page, or the print output.
- Adding new actions to the menu.

## Decisions

### Split button built from `Group attached`, `Button`, and `Menu`

Follow the Chakra docs pattern: a `Group attached` containing the primary
`Button asChild` wrapping the existing `RouterLink` to `/$id/edit`, and an
`IconButton` (`LuChevronDown`, `aria-label="Weitere Aktionen"`) as
`Menu.Trigger`. Menu items are "Drucken / PDF" (`LuPrinter`) and "Löschen"
(`LuTrash2`, `color="fg.error"`), separated by `Menu.Separator` so the
destructive action is set apart. The menu is portalled and positioned
`bottom-end`.

`Menu.Root` wraps the whole `Group`, so that the button and `Menu.Trigger` are
the group's direct children. `Group` marks only its direct React children with
`data-first`/`data-last`; with `Menu.Root` inside the group, which renders no
element, the trigger kept its rounded inner corners. Because the solid parts
share one background color, the trigger gets a subtle light start border
(`whiteAlpha.500`) as the visible split, as in the outline example of the
Chakra docs.

Alternative: a plain kebab `IconButton` menu next to an edit button. Rejected
because the user explicitly asked for the split menu pattern, which keeps edit
and the menu visually connected.

### Open the delete dialog from a menu item via controlled state

The `Dialog.Root` is already controlled through `dialogOpen`. Remove the
`Dialog.Trigger`, keep the `Dialog.Root` outside the menu, and set
`dialogOpen` to `true` from the menu's `onSelect` (`value === 'delete'`). This
avoids nesting the dialog inside the menu content, which would unmount it when
the menu closes. Initial focus stays on the cancel button through the existing
`initialFocusEl`/`requestAnimationFrame` logic. Because there is no trigger,
focus after closing the dialog is returned explicitly to the menu trigger via a
ref (`finalFocusEl`).

### Sync-failure state

Keep the existing `aria-disabled`/`data-disabled`/`tabIndex` handling on the
edit link and disable the "Löschen" `Menu.Item` with `disabled={syncFailed}`.
The menu trigger stays enabled because print is still allowed. `deleteRecipe`
keeps its own `syncBlockedMessage` guard at the mutation entry point.

### Responsive layout

The action bar keeps its current structure and `order` switch. On narrow
screens the `Stack` stays `direction="column"` with stretched children; the
split `Group` gets `width="full"` with the primary button growing
(`flex="1"`) and the icon button at its natural width. On wide screens the group
has its natural width. The mobile-only `Separator` moves before the back action,
so the narrow order becomes: recipe, separator, sharing controls, separator,
back action, split button. The separator remains `aria-hidden` and
`data-print-hide` applies through the parent.

## Risks / Trade-offs

- [Print and delete are one extra click away] → Acceptable per request; edit
  stays a direct action.
- [Focus handling differs without a dialog trigger] → Return focus to the menu
  trigger on close and cover dialog opening and initial focus in a test.
- [jsdom does not render Chakra positioning precisely] → Tests assert roles,
  labels, enabled state, and that menu items open print/dialog; visual layout is
  checked manually in the browser at narrow and wide widths.
