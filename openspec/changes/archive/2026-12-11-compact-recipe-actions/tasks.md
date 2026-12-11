# Tasks

## 1. Split menu button

- [x] 1.1 In `RecipeViewPage.tsx`, replace the print, edit, and delete buttons with a `Group attached` split menu button: "Bearbeiten" link as primary part and an `IconButton` menu trigger labeled "Weitere Aktionen" opening "Drucken / PDF" and "Löschen" (separated, delete styled as destructive); update `RecipesPage.test.tsx` so the print test opens the menu and selects "Drucken / PDF", and verify `npm run test` passes
- [x] 1.2 Open the delete dialog from the "Löschen" menu item via the existing controlled `dialogOpen` state (no `Dialog.Trigger`), return focus to the menu trigger on close, and update the delete tests to open the dialog through the menu; verify they assert the dialog opens with "Abbrechen" focused and that confirm, cancel, and failure flows still pass
- [x] 1.3 Keep sync-failure blocking: the edit link stays `aria-disabled`, the "Löschen" menu item is disabled, and the menu trigger and "Drucken / PDF" remain usable; update the sync-failure tests accordingly and verify they pass

## 2. Responsive layout

- [x] 2.1 Move the narrow-screen `Separator` (`hideFrom="md"`) above the back action and make the split group full-width on narrow screens with the primary part growing; update the separator test to assert the separator precedes the back action and no separator sits between back action and split button, and verify it passes
- [x] 2.2 Check the reading view in the browser (`npm run dev`) at a narrow and a wide width: wide shows back left and split button right; narrow shows recipe, separator, sharing controls, separator, back action, split button; print preview still hides all actions

## 3. Documentation and checks

- [x] 3.1 Update the "Printing and PDF" section of `README.md` to say "Drucken / PDF" is in the actions menu next to "Bearbeiten", and verify the wording matches the UI
- [x] 3.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify all succeed

## Workflow follow-up

- Archive the change on the feature branch before merging to `master`.
