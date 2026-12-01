# Tasks

## 1. Recipe data and migration

- [ ] 1.1 Add the predefined legacy categories, hierarchy, and units and shared recipe validation; verify valid optional fields, title, ratings, difficulty, and ingredient validation with focused tests.
- [ ] 1.2 Extend the recipe and image schema with ordered structured data and a revision; generate a Drizzle migration and verify existing name-only recipes retain their ID, name, and owner.
- [ ] 1.3 Verify the chosen recipe column types round-trip through the authenticated Electric shape and collection, including empty optional data and ordered ingredients.

## 2. Image and rich-text processing

- [ ] 2.1 Implement bounded, authenticated image validation and WebP optimization; test JPEG, PNG, WebP, orientation, transparency, resizing, no upscaling, the 10 MiB limit, corrupt bytes, and unsupported formats.
- [ ] 2.2 Select compatible rich-text editing and allowlist sanitization dependencies; verify supported formatting round-trips and unsafe markup cannot execute.

## 3. Recipe persistence and synchronization

- [ ] 3.1 Extend the authenticated save API for complete recipe creation and server-side validation; verify minimal and full saves, duplicate names, invalid values, and owner assignment.
- [ ] 3.2 Implement atomic owner-and-revision-checked editing and image keep, replace, and remove actions; verify stale and image-only conflicts, ownership protection, and rollback on failure.
- [ ] 3.3 Add authenticated, no-store recipe image retrieval; verify owner access, denial for other users, and deletion with the recipe or account.
- [ ] 3.4 Integrate create and update with session-scoped TanStack DB and Electric transaction confirmation; test synchronization, failures, recovery, and delayed responses after account changes.
- [ ] 3.5 Update directly affected API, schema, and operational documentation; verify migration, image limits, and synchronization behavior are accurately described.

## 4. Recipe editor

- [ ] 4.1 Add the shared create/edit form with optional legacy fields, existing values, predefined category and unit choices, and clearable rating and difficulty; verify minimal, populated, and name-only existing recipes.
- [ ] 4.2 Implement adding, editing, removing, and accessible reordering of ingredients; verify required ingredient names, optional amount and unit, and saved ordering.
- [ ] 4.3 Implement free tags with suggestions from the current user's recipes; verify creation, removal, reuse, and isolation from other users.
- [ ] 4.4 Integrate the rich-text editor and image upload, replacement, removal, and preview; verify reopening saved content and reporting invalid images without losing the draft.

## 5. Navigation and conflict recovery

- [ ] 5.1 Connect creation and editing to the existing list and return with success feedback after persistence; verify the correct recipe opens and failures do not report success.
- [ ] 5.2 Warn before discarding unsaved changes in app navigation and browser unload where supported; verify cancelling retains the complete draft.
- [ ] 5.3 Present stale-edit conflicts while retaining the complete draft and offer deliberate reload with discard confirmation; verify concurrent edits and image conflicts.
- [ ] 5.4 Update directly affected user-facing documentation for creating and editing recipes; verify the documented steps match the delivered interface.

## 6. Integration verification

- [ ] 6.1 Exercise migration, full create/edit/image flows, concurrent editing, session changes, and Electric synchronization against the local stack; verify persisted results and isolation.
- [ ] 6.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; resolve failures caused by this change.
