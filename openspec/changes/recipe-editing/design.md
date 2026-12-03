# Design

## Context

The current PostgreSQL recipe row contains an ID, name, and owner. An
authenticated Electric shape synchronizes the owner's rows into a session-scoped
TanStack DB collection; create and delete mutations return a PostgreSQL
transaction ID for synchronization. The existing list has a name-only form.
See the proposal and recipe-management delta for scope and behavior.

## Goals / Non-Goals

**Goals:**

- Extend the existing ownership and synchronization model without losing
  name-only recipes or allowing stale edits to overwrite newer data.
- Make recipe and image changes one persistent operation, with meaningful
  errors and recoverable unsaved form state.

**Non-Goals:**

- Redesigning the dashboard, creating a recipe detail view, editing or
  optimizing images, managing categories or units, migrating legacy data, or
  automatically merging edits.

## Decisions

### Persist recipe content with a revision

Extend `recipes` with optional recipe fields, ordered ingredients and tags,
and a non-null revision initialized for existing rows. Keep `name` as the
existing title field and preserve UUIDs and owners. Use structured data for
tags and ingredients rather than the legacy comma-separated tags; choose
PostgreSQL types that are supported end-to-end by Electric and the collection
schema. Keep the legacy predefined category hierarchy and unit list as shared
validated reference data, not per-user editable records.

Store original image bytes and their validated media type separately from the
synchronized recipe shape, associated with the recipe and removed with it.
This avoids shipping image bytes with
every list update. Reference metadata in the synchronized recipe row if needed
to invalidate previews. Alternatives are separate ingredient/tag collections
and embedding images in the shape; these add synchronization complexity or
unnecessary transfer for this scope.

### Use an authenticated, atomic save boundary

Extend the authenticated recipe API and collection mutation integration for
full create and update operations. A save request carries the recipe data,
the expected revision for edits, and an explicit image action: keep, replace,
or remove. Transfer replacement bytes in a bounded multipart request rather
than embedding base64 in a synchronized row. Validate all data and image
uploads on the server before committing.

In one database transaction, update the owner-scoped recipe and image, then
return the transaction ID needed by TanStack DB to await Electric
synchronization. An update compares ID, owner, and expected revision in the
database and increments the revision atomically. A zero-row result is
distinguished between an owned stale version and a missing or unauthorized
recipe without exposing another owner's data. A conflict response is distinct
from ordinary validation and persistence failures. Include the revision
change for image-only saves so they also participate in conflict detection.

The form keeps its local draft, including a selected replacement image, when a
save fails or conflicts. A deliberate reload fetches the latest owned version
and confirms before discarding the draft. The session scope aborts pending
requests and prevents delayed data from a former session entering the current
one. A successfully saved draft must not be cached again while navigation is
pending; reopening an editor uses the newly loaded recipe and revision.
Reuse the current no-store policy for authenticated shape and image
responses. Separate image and recipe writes were rejected because partial
success would violate the save contract.

### Validate images and formatted text at the server boundary

Enforce the 10 MiB upload limit and validate the claimed media type and image
data without changing the original bytes. Do not apply a pixel limit, resize,
or re-encode. Preserve image metadata, which can include location information,
and report invalid uploads explicitly. An image editor is deferred.

Use Jodit React for the preparation editor, with only bold, italic, underline,
unordered-list, and ordered-list controls. Keep the existing server-side
allowlist sanitizer and verify that it preserves these formats while removing
unsafe markup. Raw legacy HTML rendered without sanitization is not acceptable.
Retain the selected image preview in place of the upload dropzone and expose
separate change and remove actions below it. Scope list styles to the Jodit
editing surface and size the editor to the available form width.

### Extend the existing navigation and form

Replace the list's name-only creation entry with a link to `/new` and add an
edit link to `/:id/edit` for each existing list item. Both routes use the shared
create/edit form. Form state remains separate from synchronized collection
state while a user edits, so incoming changes do not silently replace a draft.
Provide accessible reordering, validation and error feedback, and a navigation
blocker for in-app navigation. Disable browser unload confirmation; an actual
reload or tab close can discard unsaved changes. On successful persistence,
return to the existing list and show confirmation.

Present ingredients in a width-constrained table with a trailing empty
row derived from the draft, rather than stored in it. Editing any field of that
row adds it to the draft and exposes another empty row; untouched placeholders
do not affect validation, persistence, or unsaved-change detection.
Order the columns amount, unit, then ingredient name, with no visible actions
heading. Use each populated row as its sortable handle for pointer, touch,
and keyboard support, while keeping form controls interactive. Keep temporary
row identities separate from the persisted recipe data.

Give the editor a wide container and arrange the form in one column on narrow
screens and two columns on desktop. Keep the title, subtitle, tags, category,
and image together in the upper section; pair the time and
rating/difficulty/servings fields in two columns; place ingredients beside
preparation; and keep the source field full-width below them.
Left-align the large Chakra rating control and vertically center it within the
height of a standard input, with its clear action alongside it.
Use Chakra UI's `SegmentGroup` for the easy, medium, and hard difficulty
options, with a visible field label, the same height as standard input
controls, and no empty choice or clear action.

When session validation runs after a tab becomes visible, keep the current
route subtree mounted but hide and disable it until verification completes.
This prevents the session check from disposing the recipe collection and
resetting the page. A changed session still changes the keyed signed-in
subtree, ensuring the previous session's route and data are discarded.

## Risks / Trade-offs

- **Electric type compatibility** -> Verify the selected structured column
  types, revision, update flow, and transaction IDs with real synchronization
  tests before relying on them.
- **Image decoding and storage cost** -> Bound request bytes, validate before
  the transaction, and avoid sending binary data through Electric. No
  pixel-based input limit or image processing is introduced.
- **Image metadata** -> Original files retain their metadata; the upload area
  does not add a separate metadata notice.
- **Unsafe rich text** -> Use server-side allowlist sanitization and test
  malicious input as well as supported formatting.
- **Concurrent save or session change** -> Use an atomic owner-and-revision
  predicate, discard former-session responses, and test conflict, image-only,
  and account-switch cases.
- **Navigation warning limitations** -> In-app navigation warns about unsaved
  changes, but a browser reload or tab close can discard them without warning.

## Migration Plan

Generate and commit a Drizzle migration that adds compatible nullable fields,
structured-data defaults, a revision for existing rows, and image storage.
Existing names, identities, and ownership remain unchanged. Deploy database
and application changes in a coordinated release, checking existing
name-only recipes and synchronization. A rollback to old application code
requires retaining the additive schema; rolling back the schema after users
have saved new details would lose those details and requires a backup and an
explicit recovery plan.
