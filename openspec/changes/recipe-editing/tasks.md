# Tasks

## 1. Recipe data and migration

- [x] 1.1 Add the predefined legacy categories, hierarchy, and units and shared recipe validation; verify valid optional fields, title, ratings, difficulty, and ingredient validation with focused tests.
- [x] 1.2 Extend the recipe and image schema with ordered structured data and a revision; generate a Drizzle migration and verify existing name-only recipes retain their ID, name, and owner.
- [x] 1.3 Verify the chosen recipe column types round-trip through the authenticated Electric shape and collection, including empty optional data and ordered ingredients.

## 2. Image and rich-text processing

- [x] 2.1 Implement bounded, authenticated validation and unchanged storage of original images; test JPEG, PNG, WebP, the 10 MiB limit, corrupt bytes, and unsupported formats.
- [x] 2.2 Select compatible rich-text editing and allowlist sanitization dependencies; verify supported formatting round-trips and unsafe markup cannot execute.

## 3. Recipe persistence and synchronization

- [x] 3.1 Extend the authenticated save API for complete recipe creation and server-side validation; verify minimal and full saves, duplicate names, invalid values, and owner assignment.
- [x] 3.2 Implement atomic owner-and-revision-checked editing and image keep, replace, and remove actions; verify stale and image-only conflicts, ownership protection, and rollback on failure.
- [x] 3.3 Add authenticated, no-store recipe image retrieval; verify owner access, denial for other users, and deletion with the recipe or account.
- [x] 3.4 Integrate create and update with session-scoped TanStack DB and Electric transaction confirmation; test synchronization, failures, recovery, and delayed responses after account changes.
- [x] 3.5 Update directly affected API, schema, and operational documentation; verify migration, image limits, and synchronization behavior are accurately described.

## 4. Recipe editor

- [x] 4.1 Add the shared create/edit form with optional legacy fields, existing values, predefined category and unit choices, and clearable rating; verify minimal, populated, and name-only existing recipes.
- [x] 4.2 Implement adding, editing, removing, and accessible reordering of ingredients; verify required ingredient names, optional amount and unit, and saved ordering.
- [x] 4.3 Implement free tags with suggestions from the current user's recipes; verify creation, removal, reuse, and isolation from other users.
- [x] 4.4 Integrate the rich-text editor and image upload, replacement, removal, and preview; verify reopening saved content and reporting invalid images without losing the draft.
- [x] 4.5 Add an accessible drag-and-drop and browse upload area, including GIF support; remove the metadata notice from the form.
- [x] 4.6 Replace Tiptap with Jodit React and limit the preparation toolbar to bold, italic, underline, unordered list, and ordered list; verify formatted content survives save and reopen.
- [x] 4.7 Hide the upload area after image selection and provide adjacent change and remove actions; verify replacing a new or saved image and removing it.
- [x] 4.8 Make Jodit lists visibly render their markers and expand the editor to the available form width.
- [x] 4.9 Replace the rating dropdown with an accessible, clearable five-star control; verify selection and clearing.
- [x] 4.10 Present easy, medium, and hard in a Chakra segmented control matching standard input height, with a visible label, no "Keine" choice, and no difficulty removal action; verify selection only.
- [x] 4.11 Arrange the recipe form in two desktop columns and stack sections on narrow screens; keep ingredients beside preparation and source full-width.
- [x] 4.12 Enlarge the rating control, left-align it, and vertically center it within standard input height.
- [x] 4.13 Display ingredients in a responsive table with an automatic empty row, preserving validation, removal, reordering, and clean-draft behavior.
- [x] 4.14 Order ingredient columns as amount, unit, and name; replace move buttons with accessible drag-and-drop and remove the visible actions heading.
- [x] 4.15 Make populated rows draggable without a visible handle and fit the ingredient table within its available width without horizontal scrolling.
- [x] 4.16 Expand the empty row's ingredient field across the action column, while retaining the action cell for populated rows.

## 5. Navigation and conflict recovery

- [x] 5.1 Connect creation and editing to the existing list and return with success feedback after persistence; verify the correct recipe opens and failures do not report success.
- [x] 5.2 Warn before discarding unsaved changes in app navigation; verify cancelling retains the complete draft.
- [x] 5.3 Present stale-edit conflicts while retaining the complete draft and offer deliberate reload with discard confirmation; verify concurrent edits and image conflicts.
- [x] 5.4 Update directly affected user-facing documentation for creating and editing recipes; verify the documented steps match the delivered interface.
- [x] 5.5 Add dedicated `/new` and `/:id/edit` routes backed by the shared recipe form; verify create/edit navigation and save return behavior.
- [x] 5.6 Preserve the mounted signed-in route during same-session visibility revalidation while keeping private content hidden until verification completes.
- [x] 5.7 Disable browser unload confirmation while retaining the in-app unsaved-change warning; document the risk of losing a draft on reload or tab close.
- [x] 5.8 Discard a completed draft during save navigation; verify repeated edits use the latest revision and genuine conflicts still preserve the draft.

## 6. Integration verification

- [x] 6.1 Exercise migration, full create/edit/image flows, concurrent editing, session changes, and Electric synchronization against the local stack; verify persisted results and isolation.
- [x] 6.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; resolve failures caused by this change.
- [x] 6.3 Verify dedicated recipe URLs, navigation blockers, and that tab revalidation preserves the current route and unsaved form state.
