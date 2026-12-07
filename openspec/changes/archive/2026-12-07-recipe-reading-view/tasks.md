# Tasks

## 1. Recipe reading

- [x] 1.1 Add the signed-in ID-based reading route and session-scoped loading; test direct access, loading failures, inaccessible recipes, session changes, and external updates or deletion.
- [x] 1.2 Present all saved details, including ordered ingredients, formatted preparation, and the authenticated image; test populated and missing values, supported formatting, and unsafe markup.
- [x] 1.3 Add a dashboard return action, star rating, and a difficulty badge matching the dashboard; verify navigation and optional metadata in focused tests.

## 2. Actions and navigation

- [x] 2.1 Make the whole dashboard tile an accessible link and remove its edit and delete controls; test keyboard access and distinct recipes with equal names.
- [x] 2.2 Move editing and confirmation-based deletion to the reading view; test cancellation, safe initial focus, success, failure, and return to the dashboard after successful deletion.
- [x] 2.3 Return to the reading view after saving or cancelling edits, retain the unsaved-changes guard, and show save feedback there; test those flows and unchanged creation navigation.
- [x] 2.4 Update relevant README and application documentation; verify navigation and commands match the implementation.

## 3. Integration verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; resolve regressions caused by the change.

## 4. Review feedback

- [x] 4.1 Arrange reading actions responsively with edit as the primary action, position the image near the top, and remove visible rating and category labels; verify the layout and accessible actions with focused tests.
- [x] 4.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, and strict OpenSpec validation after the review changes.
- [x] 4.3 Show an image placeholder, move rating and difficulty below the image, and make preparation full-width beneath the two-column details; verify populated and missing values and responsive layout.
- [x] 4.4 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, and strict OpenSpec validation after the layout changes.
- [x] 4.5 Move rating and difficulty above the image with extra spacing, place category near the title, and render tags as badges; verify populated and missing values and responsive layout.
- [x] 4.6 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, and strict OpenSpec validation after the review changes.
- [x] 4.7 Remove the tags label and place servings below the times with additional spacing; verify present and missing metadata with focused tests.
- [x] 4.8 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, and strict OpenSpec validation after the review changes.
- [x] 4.9 Place tags below the image and servings in the ingredients heading with lighter weight; verify recipes with and without images, servings, and ingredients.
- [x] 4.10 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, and strict OpenSpec validation after the review changes.
- [x] 4.11 Place tag badges directly after the category and allow them to wrap; verify placement and missing category or tags.
- [x] 4.12 Run the required checks and strict OpenSpec validation after the review changes.
- [x] 4.13 Place tags close below the category with more space before the time details; verify placement, wrapping, and missing values.
- [x] 4.14 Run the required checks and strict OpenSpec validation after the review changes.
- [x] 4.15 Add a mobile-only horizontal separator between the back and edit actions; verify its position and responsive visibility.
- [x] 4.16 Run the required checks and strict OpenSpec validation after the review changes.
- [x] 4.17 Add vertical spacing around the mobile action separator.
- [x] 4.18 Run the required checks and strict OpenSpec validation after the review changes.
