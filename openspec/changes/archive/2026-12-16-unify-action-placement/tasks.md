# Tasks

## 1. Baseline

- [x] 1.1 Capture headless-browser screenshots at a narrow (390px) and a wide (1280px) viewport against a throwaway local stack of the recipe form, link and photo import dialogs, recipe deletion dialog, filter drawer, settings page (password, avatar editor, account deletion dialog), sign-in, recovery, verification notice, and a shared recipe page; verify the screenshots exist as the before reference

## 2. Shared closing-action component

- [x] 2.1 Add `src/components/FormActions.tsx` per design.md (row and right-aligned from `md`, full-width `column-reverse` below, `stacked` prop, optional `auxiliary` slot rendered first and above the closing group on narrow displays) and verify with a co-located `FormActions.test.tsx` that children render in the given DOM order, the auxiliary action renders before them, and the stacked variant applies the narrow layout
- [x] 2.2 Add the placement convention (closing vs contextual actions, primary rightmost on wide and on top on narrow displays, use `FormActions`, exceptions) to `AGENTS.md` and verify it matches the spec and component API

## 3. Recipe screens

- [x] 3.1 Use `FormActions` for "Abbrechen" and "Rezept speichern" in `RecipeForm`, with cancel first; keep image actions and the conflict reload start-aligned; verify `RecipeForm` tests pass and a test asserts the cancel button precedes the save button in DOM order
- [x] 3.2 Use `FormActions` in `RecipeImport` and `RecipePhotoImport` instead of their inline stacks and verify the existing import tests pass
- [x] 3.3 Use `FormActions` in the recipe deletion dialog footer of `RecipeViewPage` and in the filter drawer footer of `RecipesPage`, keeping the drawer footer fixed below the scrolling body; verify existing tests pass

## 4. Settings and account screens

- [x] 4.1 Use `FormActions` for the password submit in `PasswordSettings`, the account deletion trigger and the deletion dialog footer in `SettingsPage` (dropping the `sm` breakpoint and right-aligned narrow stack), and verify settings tests pass
- [x] 4.2 Use `FormActions` with the `auxiliary` slot for "Anderes Bild auswählen" in the `AvatarEditorForm` footer, keep "Avatar entfernen" in `AvatarSettings` start-aligned at natural width, and verify avatar tests pass
- [x] 4.3 Use `FormActions` for "Zur Anmeldung" after account deletion in `AuthenticatedApp` and verify its test passes

## 5. Authentication and about pages

- [x] 5.1 Use `FormActions` with `stacked` for the closing actions in `AuthPage` (sign-in/up, recovery request, verification notice) and `ResetPasswordPage`; order the verification notice so the primary "Zur Anmeldung" is on top; verify auth tests pass and a test asserts the verification notice order
- [x] 5.2 Make "Abhängigkeiten anzeigen" and "Ältere Änderungen anzeigen" on `AboutPage` start-aligned at natural width and verify the about page tests pass

## 6. Integration

- [x] 6.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build` and verify all pass
- [x] 6.2 Repeat the screenshots from 1.1 and verify against the spec scenarios that closing actions are right-aligned with the primary rightmost at 1280px, full width with the primary on top at 390px, auth cards are full width at both sizes, "Anderes Bild auswählen" sits above the avatar dialog's closing actions at 390px, and contextual actions, `ErrorState` actions, the centered shared recipe call to action, and the recipe view header are unchanged

## Workflow follow-up

- Archive the change on the feature branch after implementation and review, before merging to `master`.
