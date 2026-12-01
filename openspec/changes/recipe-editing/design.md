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

- Redesigning the dashboard, creating a recipe detail view, managing
  categories or units, migrating legacy data, or automatically merging edits.

## Decisions

### Persist recipe content with a revision

Extend `recipes` with optional recipe fields, ordered ingredients and tags,
and a non-null revision initialized for existing rows. Keep `name` as the
existing title field and preserve UUIDs and owners. Use structured data for
tags and ingredients rather than the legacy comma-separated tags; choose
PostgreSQL types that are supported end-to-end by Electric and the collection
schema. Keep the legacy predefined category hierarchy and unit list as shared
validated reference data, not per-user editable records.

Store image bytes separately from the synchronized recipe shape, associated
with the recipe and removed with it. This avoids shipping image bytes with
every list update. Reference metadata in the synchronized recipe row if needed
to invalidate previews. Alternatives are separate ingredient/tag collections
and embedding images in the shape; these add synchronization complexity or
unnecessary transfer for this scope.

### Use an authenticated, atomic save boundary

Extend the authenticated recipe API and collection mutation integration for
full create and update operations. A save request carries the recipe data,
the expected revision for edits, and an explicit image action: keep, replace,
or remove. Transfer replacement bytes in a bounded multipart request rather
than embedding base64 in a synchronized row. Validate all data on the server
and prepare replacement images before committing.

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
one. Reuse the current no-store policy for authenticated shape and image
responses. Separate image and recipe writes were rejected because partial
success would violate the save contract.

### Validate images and formatted text at the server boundary

Reuse `sharp` for bounded image decoding, orientation, proportional resizing,
and WebP encoding; reject uploads exceeding 10 MiB, invalid bytes, or a
content type inconsistent with the decoded image. Enforce a safe input pixel
limit and surface processing errors. Preserve alpha and avoid upscaling.
Store only the processed image.

Use an established rich-text editor and an established allowlist sanitizer
compatible with the supported formatting; validate/sanitize on the server
and render only safe content in the editor and eventual display. Verify
round-trip behavior and dependency compatibility before selecting libraries.
Raw legacy HTML rendered without sanitization is not acceptable. The exact
editor package is an implementation choice, not a change to the user-facing
contract.

### Extend the existing navigation and form

Replace the list's name-only creation entry with access to a shared create/edit
form and add an edit action to each existing list item. Form state remains
separate from synchronized collection state while a user edits, so incoming
changes do not silently replace a draft. Provide accessible reordering,
validation and error feedback, and a navigation blocker plus browser unload
warning where supported. On successful persistence, return to the existing list
and show confirmation.

## Risks / Trade-offs

- **Electric type compatibility** -> Verify the selected structured column
  types, revision, update flow, and transaction IDs with real synchronization
  tests before relying on them.
- **Image decoding and storage cost** -> Bound request bytes and input pixels,
  process before transaction, and avoid sending binary data through Electric.
- **Unsafe rich text** -> Use server-side allowlist sanitization and test
  malicious input as well as supported formatting.
- **Concurrent save or session change** -> Use an atomic owner-and-revision
  predicate, discard former-session responses, and test conflict, image-only,
  and account-switch cases.
- **Navigation warning limitations** -> Browser unload prompts are controlled
  by the browser and cannot guarantee protection from all termination cases.

## Migration Plan

Generate and commit a Drizzle migration that adds compatible nullable fields,
structured-data defaults, a revision for existing rows, and image storage.
Existing names, identities, and ownership remain unchanged. Deploy database
and application changes in a coordinated release, checking existing
name-only recipes and synchronization. A rollback to old application code
requires retaining the additive schema; rolling back the schema after users
have saved new details would lose those details and requires a backup and an
explicit recovery plan.
