# Proposal

## Why

Buttons are placed inconsistently across the app: closing actions are
left-aligned in the recipe form, right-aligned in dialogs, stretched on auth
pages, and stacked in different orders and widths on narrow displays. The
primary action sometimes comes first and sometimes last, so users cannot rely
on where to find it.

## What Changes

- Define two placement roles for buttons:
  - **Closing actions**: the final action or action group of a form, section,
    dialog, or drawer, whether it submits or opens a follow-up dialog. On wide
    displays they are right-aligned in one row with the primary action
    rightmost; on narrow displays they span the full width, stacked, with the
    primary action on top.
  - **Contextual actions**: actions within content that belong to one element
    (image change/remove, avatar removal, conflict reload, retry inside an
    alert, disclosure toggles). They stay start-aligned at their natural width.
- Keep explicit exceptions: `ErrorState` actions and the shared recipe's
  "Zu meinen Rezepten hinzufügen" call to action stay centered, narrow auth
  cards always use the narrow-display closing layout, and the recipe reading
  view header keeps its existing back/split-button layout.
- Apply the rule to the recipe form, link and photo import, avatar editor,
  recipe and account deletion dialogs, filter drawer, password change, account
  deletion trigger, post-deletion confirmation, and auth pages. This moves the
  recipe form's save action to the right and reverses its button order.
- Introduce one shared closing-action component so placement is defined once,
  and document the rule in `AGENTS.md`.

## Capabilities

### New Capabilities

- `action-placement`: Consistent placement, order, and responsive width of
  closing and contextual actions across forms, sections, dialogs, and drawers.

### Modified Capabilities

None. Existing requirements on the recipe reading view header, filter drawer
footer visibility, and error presentation remain valid and are referenced as
exceptions or compatible behavior.

## Impact

- New shared component in `src/components/` for closing actions, with a
  co-located test.
- Updated layouts in `src/components/recipes/` (`RecipeForm`, `RecipeImport`,
  `RecipePhotoImport`, `RecipeViewPage` deletion dialog, `RecipesPage` filter
  drawer), `src/components/settings/` (`SettingsPage`, `PasswordSettings`,
  `AvatarEditorForm`, `AvatarSettings`), `src/components/auth/`
  (`AuthPage`, `ResetPasswordPage`, `AuthenticatedApp`), and
  `src/components/about/AboutPage`.
- Tests asserting button order or layout may need updates.
- `AGENTS.md` gains a placement convention. No API, data, or dependency
  changes.
