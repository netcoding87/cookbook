# Tasks

## 1. Recipe reading

- [ ] 1.1 Add the signed-in ID-based reading route and session-scoped loading; test direct access, loading failures, inaccessible recipes, session changes, and external updates or deletion.
- [ ] 1.2 Present all saved details, including ordered ingredients, formatted preparation, and the authenticated image; test populated and missing values, supported formatting, and unsafe markup.
## 2. Actions and navigation

- [ ] 2.1 Make the whole dashboard tile an accessible link and remove its edit and delete controls; test keyboard access and distinct recipes with equal names.
- [ ] 2.2 Move editing and confirmation-based deletion to the reading view; test cancellation, safe initial focus, success, failure, and return to the dashboard after successful deletion.
- [ ] 2.3 Return to the reading view after saving or cancelling edits, retain the unsaved-changes guard, and show save feedback there; test those flows and unchanged creation navigation.
- [ ] 2.4 Update relevant README and application documentation; verify navigation and commands match the implementation.

## 3. Integration verification

- [ ] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; resolve regressions caused by the change.
