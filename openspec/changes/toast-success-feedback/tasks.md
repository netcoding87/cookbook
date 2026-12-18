# Tasks

## 1. Shared toaster

- [x] 1.1 Add Chakra's `toaster` snippet as `src/components/ui/toaster.tsx` with the Chakra CLI (adding only a German region label and `data-print-hide`) and verify `npm run typecheck` passes
- [x] 1.2 Render `<Toaster />` once inside the `Provider` in `src/routes/__root.tsx` and verify `npm run build` succeeds
- [x] 1.3 Add `src/lib/feedback.ts` with `notifySuccess` (`success`, 5 s duration) and `notifyPending` (`info`, 20 s duration); cover type and duration with a co-located unit test
- [x] 1.4 Render `<Toaster />` in `renderPage` (`src/test/render.tsx`) and verify a component test can find a toast created through `notifySuccess` by its text

## 2. Recipe feedback

- [x] 2.1 Fire `notifySuccess('Rezept erfolgreich gespeichert.')` or `notifyPending(syncPendingSavedMessage)` in `RecipeEditorPage.onSaved` before navigating; update `RecipeEditorPage.test.tsx` to assert the toast after create and edit, and no toast on cancel
- [x] 2.2 Fire `notifyPending(syncPendingDeletedMessage)` for a pending deletion in `RecipeViewPage`; keep the deletion error inline; update `RecipeViewPage.test.tsx` for the pending toast and for an inline error without a toast
- [x] 2.3 Remove `RecipeFeedbackContext` (file, provider in `SignedInContent`, consumers in `RecipesPage`, `RecipeViewPage`, `RecipeImport`, `RecipeEditorPage`, wrapper in `src/test/render.tsx`) and verify `grep -r RecipeFeedback src` finds nothing and `SignedInRecipes.test.tsx` and the import tests pass
- [x] 2.4 Switch `RecipeSharingControls` to `notifySuccess('Link kopiert.')`, drop its local toaster and `dismiss()` calls; verify `RecipeSharingControls.test.tsx` covers the toast on success and inline error without toast on failure
- [x] 2.5 Verify the e2e recipe journey (`e2e/recipes.spec.ts`) still finds "Rezept erfolgreich gespeichert." after saving, adjusting the locator only if needed, with `npm run test:e2e`

- [x] 2.6 Confirm a successful deletion in `RecipeViewPage` with `notifySuccess('Rezept wurde gelöscht.')`; on failure keep the dialog open with an error alert above its actions and retry on confirming again; cover success toast, failure in the dialog without toast, and a successful retry in `RecipeViewPage.test.tsx`

## 3. Account feedback

- [x] 3.1 Replace the inline success text in `AvatarSettings` / `AvatarEditorForm` (`onMessage`) with `notifySuccess` for save and removal; keep errors inline; update `AvatarEditorForm.test.tsx` and add avatar removal coverage
- [x] 3.2 Replace "Dein Passwort wurde geändert." in `PasswordSettings` with `notifySuccess` and remove the lifted `passwordChanged` / `onPasswordChange` state up to `AuthenticatedApp`; keep errors inline; cover success toast and inline failure in a test
- [x] 3.3 Replace `verificationMessage` in `AuthPage` with `notifySuccess` using the existing non-disclosing text, keeping the verification instructions on the page; cover it in a test

## 4. Conventions and verification

- [x] 4.1 Add the success-toast rule (success via `src/lib/feedback.ts` toasts, failures and page states inline) to the conventions in `AGENTS.md` and verify it does not contradict the error presentation rule
- [x] 4.2 Check in a browser at a narrow and a wide viewport that toasts appear fully visible after saving a recipe, changing the avatar and copying a share link, and survive the navigation after a save
- [x] 4.3 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build` and `npm run test:e2e`, and verify all pass

## Workflow follow-up

- Archive the change on the feature branch, then open the pull request against `master`; CI checks `checks`, `unit`, `integration` and `e2e` must pass.
