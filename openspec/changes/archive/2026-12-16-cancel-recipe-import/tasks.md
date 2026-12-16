# Tasks

## 1. Client cancellation

- [x] 1.1 Let `importRecipe` and `importRecipePhoto` accept an abort signal and combine it with the scope signal in `postRecipeImport`; extend `src/db/collections.test.ts` so an aborted signal rejects without a parsed result, and verify the test passes
- [x] 1.2 Add a per-import abort controller, `cancel()` and the `'cancelled'` outcome to `useRecipeImport`, ignoring settled cancelled imports on success and failure and checking the signal after downscaling; extend `RecipeImport.hook.test.tsx` for cancel before a response, a late success, a late failure, a new import after cancelling, and cancel during downscaling, and verify they pass

## 2. Dialogs

- [x] 2.1 Let the link and photo dialogs close while an import is running, cancelling it through the cancel button, Escape and outside clicks, and cancel a running import when `RecipeImportSection` unmounts; extend `RecipeImport.test.tsx` and `RecipePhotoImport.test.tsx` for cancelling a running link and photo import (form unchanged, no error, reopened dialog without error) and unmounting during an import, and verify they pass

## 3. Server

- [x] 3.1 Pass the request's abort signal from `postRecipePhotoImport` to `recognizeRecipe`, combine it with the timeout, log a cancelled import at info level and answer with an empty `499` response; extend `recognition-client.server.test.ts` and `-api.recipe-photo-import.test.ts` for an aborted request (recognition fetch aborted, no failure warning, rate limit slot still used), and verify they pass

## 4. Documentation and verification

- [x] 4.1 Document in the README that a running import can be cancelled and still counts against the photo import limits, and verify the README section reads correctly
- [x] 4.2 Verify end to end against the production build with a slow recognition stub: cancelling closes the dialog, the form stays unchanged, a reopened dialog shows no error, and the stub sees the connection closed; then run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build`

## Workflow follow-up

- Archive the change on the feature branch before merging to master.
