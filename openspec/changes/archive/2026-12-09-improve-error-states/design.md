# Design

## Context

The current recipe scope exposes a session-scoped synchronization error and an
Electric-backed collection. The overview and reading view hide collection data
when that error is set; the reading view also requires a separate recipe request.
The signed-in shell keeps drafts mounted while session verification is pending,
but hides private content. TanStack Router supplies a global error boundary, while
the root document's Chakra provider sits outside the routed content.

See the proposal and specification deltas for the intended user-visible behavior.

## Goals / Non-Goals

**Goals:**

- Reuse existing presentation and router facilities where possible.
- Preserve the distinction between an interrupted recipe stream and an
  unverified session.
- Make retry and read-only behavior safe for in-flight work and session changes.

**Non-Goals:**

- Offline access when the current session cannot be verified.
- Persistent offline storage, queued writes, or changes to server access rules.
- Converting form validation and action errors into full-page illustrations.
- Claiming that client error boundaries catch server-rendering, event-handler,
  or arbitrary asynchronous failures.

## Decisions

### Shared presentation and limited illustration categories

Adapt the existing Chakra empty-state pattern into a reusable presentation for
page and section failures, with contextual heading, description, illustration,
optional action, and explicit alert support. Keep the warning on a still-visible
recipe list compact rather than replacing the data. Use three local illustration
categories: connection/synchronization, unavailable content, and unexpected
errors. Preserve the existing unavailable shared-link presentation and its lack
of an action.

Keep inline form and action errors next to their controls. Use compact image
fallbacks for recipe images and the existing avatar fallback chain. An absent
image is not a failed image. A separate component for each failure or a
full-page illustration for every inline error would create visual noise.

### Recovery at the smallest useful scope

Where possible, retry the failing request or reset the relevant router boundary
without reloading the document. Preserve successful, unrelated content and show
repeated failures. For unavailable routes or links, use contextual navigation
instead of retrying an unchanged invalid resource. A full reload is a last
resort; any application-provided action that would discard a draft must warn
before doing so. Existing session revalidation and automatic Electric retries
remain in effect.

### Router and shell failure boundaries

Configure TanStack Router's error and not-found presentation rather than relying
on its defaults. Place an independent client-side boundary around the outer
provider in the root document, using available router/React boundary facilities.
Its fallback must not require the provider that may have failed. Keep the HTML
document and scripts valid, and report failures without exposing sensitive
details or share tokens. Existing explicit error handling remains responsible
for asynchronous operations; a boundary is not a replacement for it.

### Session-scoped last synchronized data

Track whether the current recipe scope has successfully synchronized and retain
only that session's last confirmed synchronized data for read-only rendering
during a subsequent stream error. Do not equate an initial empty or partially
loaded collection with a successfully synchronized empty collection. Do not
present optimistic, unconfirmed mutations as confirmed data.

Allow the recipe detail view to read an existing synchronized recipe without
requiring its independent fresh request while synchronization is failing.
Clearly label it as potentially stale. When no confirmed data exists, show the
failure instead. A scope disposal, session change, or failed session verification
must never expose the previous session's data; a session-verification failure
continues to hide private content even if the stream has a snapshot. Avoid
persisting the snapshot in browser or intermediary caches.

### Guard changes at the action and mutation boundaries

Expose the session-scoped synchronization status to the overview, detail,
editor, and sharing controls. Disable creation, new edit sessions, deletion, and
sharing changes during a stream error, including direct route entry and
submission paths. Check the current status immediately before starting a
mutation as well as disabling its control, so an already open dialog or a
stale handler cannot bypass the restriction.

Keep an already mounted form and its draft editable locally; disable only
submission until the stream catches up. Do not automatically submit on recovery.
Retain the existing revision conflict check. An operation submitted before the
failure must be handled according to its actual outcome rather than assuming
that it failed or succeeded.

This deliberately avoids offline write queues: they would require a separate
conflict, persistence, and privacy design.

## Risks / Trade-offs

- **Stale or partial data** -> Only expose confirmed current-session data,
  label it as potentially stale, and distinguish initial failure from recovery
  after a completed synchronization.
- **Optimistic updates or delayed responses cross session boundaries** ->
  Keep snapshots and pending results scoped to the verified session and discard
  them when that scope changes; test in-flight mutations and account switches.
- **An error boundary or reload loses a draft** -> Prefer targeted recovery,
  keep mounted forms during synchronization errors, and warn before an
  application-initiated destructive recovery action.
- **A boundary depends on a broken provider** -> Render the outer fallback
  independently of Chakra and verify it with a failing provider.
- **Excessive screen-reader announcements** -> Announce meaningful state
  changes, keep interactive controls outside alert text, and avoid one alert per
  failed image in a grid.
- **Sensitive details leak through diagnostics** -> Log errors safely without
  tokens, private recipe data, or sensitive URL components.

## Migration Plan

No schema or data migration is needed. Deploy the application and its new local
illustrations together. Roll back by redeploying the previous application image;
existing recipes and sharing settings remain unchanged.
