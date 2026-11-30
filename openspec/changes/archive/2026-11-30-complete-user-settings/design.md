# Design

## Context

See the proposal for motivation and the delta specs for behavior. The signed-in
application currently owns session checks, sign-out, deletion, and recipe
scope in one component. Better Auth stores provider image URLs in `user.image`,
and its password change endpoint requires a current credential password.
PostgreSQL is the durable store; the app container has no persistent upload
volume.

## Goals / Non-Goals

**Goals:**

- Keep account actions behind the existing verified-session boundary and
  preserve recipe isolation and deletion behavior.
- Reuse existing Chakra UI, Better Auth, password validation, and navigation
  patterns, adding only the image editor and necessary image handling.
- Keep original uploads local to the browser and persist a bounded crop.

**Non-Goals:**

- Creating a password for social-only accounts, password reset, profile name
  editing, or a new account-linking workflow.
- HEIC conversion, external image storage, and proxying provider images.
- Persisting original images or enabling recropping without re-uploading.

## Decisions

### Navigation and settings

Add a directly addressable settings route inside the verified signed-in
application, retaining the shared header and session lifecycle. Use Chakra's
menu and avatar components; the avatar menu contains settings and sign-out.
Keep the existing appearance selector. Present account deletion in an alert
dialog requiring the user's email address. Validate the email and session ID on
the server, then use Better Auth's direct account deletion, including its
session freshness check and cascading user foreign keys. Send a notification
email after deletion; if delivery to the SMTP server fails, report that failure
without misrepresenting the deletion as unsuccessful. Discontinue earlier
email confirmation links rather than allowing them to delete accounts.
Navigate between settings and recipes inside a shared signed-in layout; keep
the header visible during loading without exposing private data from an
unverified or stale session.

Use the Lucide cooking pot icon on a rounded rectangular background
consistently for the header and favicon. An inline settings panel was
considered but a route better supports refresh and browser navigation.

### Password changes

Use Better Auth's change-password operation with the current password and the
existing server-side password policy. Determine whether the authenticated user
has a credential account through an authorized server-side check or the
library's account listing; do not infer it from the provider used for the
current session. Hide the section when no credential password exists, while
also enforcing this on the server. Do not request revocation of other sessions.
Preserve visible errors, including stale sessions and invalid passwords.
Require a matching new-password confirmation and reuse the registration
requirements display.

### Avatar storage and fallback

Store one custom cropped avatar per user as bounded binary data and its content
type in PostgreSQL, separate from Better Auth's `user.image` provider URL.
Reference the user with cascade deletion. This separation preserves an existing
provider image when a custom avatar is uploaded or removed. A filesystem
volume or external object store would introduce deployment infrastructure that
is unnecessary for one small image per user.

Serve, replace, and remove only the authenticated user's avatar through
verified-session endpoints. Do not accept a client-supplied owner ID. Apply
no-store cache headers to authenticated responses and refresh the displayed
avatar after mutations or session changes; prevent stale responses from an
earlier session appearing in the current one. When no custom image exists or an
image cannot be displayed, use the provider URL directly in the browser, then
Chakra's name-based initials fallback. Never fetch provider URLs on the server.

### Crop and validate uploads

Use `react-avatar-editor` to preview and select the crop locally. Reject
originals above 10 MB or outside JPEG, PNG, and WebP before editing, with clear
errors. Export only the crop for upload; a 512 by 512 pixel crop is the
proposed default. Check actual output bytes, dimensions, content type, and
bounded request size on the server rather than trusting filename, MIME type,
or client-side checks. Ensure metadata is stripped server-side, including for
requests that bypass the editor; reject invalid or excessively large images
without changing the existing avatar.

Use accessible, labelled controls for zoom and rotation; position can be
changed directly in the editor using a pointer, touch, or the keyboard. Provide
a file picker and a drag-and-drop target, and verify touch use and small screens. The editor's own
accessibility and supported image decoding must be tested rather than assumed.
Another crop library was considered, but the selected library is tailored to
avatars and supports the project's React version.

## Risks / Trade-offs

- [Browser decoding and crop accessibility vary] -> Test the selected library
  with keyboard, touch, supported image formats, and browser failures; provide
  actionable errors without destroying the existing avatar.
- [Provider image requests disclose the browser's network address to the
  provider] -> This is the explicitly selected behavior; fall back to initials
  when the image is unavailable.
- [Session or avatar requests race with sign-out or account changes] -> Scope
  state and responses to the active verified session and use no-store responses.
- [Image parsing and storage can be abused] -> Enforce server-side size,
  format, and dimension limits and reject invalid content before persistence.
- [Credential-account state can change independently of the current sign-in
  method] -> Derive availability from the user's linked accounts, not the
  identity provider of the active session.

## Migration Plan

Generate and apply a Drizzle migration for custom avatars before deploying the
new app. Existing users retain their provider URLs and have no custom avatar
until upload. Document that database backups include custom avatars. Rolling
back the app can leave the additive table unused; dropping it would permanently
discard custom avatars and requires a separate deliberate data decision.
