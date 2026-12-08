# Design

## Context

The existing reading view is tied to an authenticated recipe collection, and
the image endpoint checks ownership. Images are stored unchanged, including
metadata. See the proposal and delta specs for the intended behavior.

## Goals / Non-Goals

**Goals:**

- Add a narrowly scoped public read path without exposing the private
  collection or mutation interfaces.
- Reuse recipe presentation where practical while keeping owner-only actions
  out of the public interface.
- Keep printing and PDF output independent of a server-side PDF generator.

**Non-Goals:**

- A searchable public recipe catalogue or account-less editing.
- Automatic updates in an already open public page.
- A separate PDF generator, structured recipe export, or recipe import.

## Decisions

### Separate public access from the authenticated collection

Use a public route outside the authenticated layout and resolve a
cryptographically random, unguessable share token on the server. Return only
the selected recipe's display fields. Keep owner identity, share management,
other recipes, and the authenticated Electric shape out of this response.
Reuse the application shell and recipe content for the public view, without
mounting authenticated providers or owner controls. Keep the theme selector,
defaulting to the system preference when none is saved; hiding action buttons
alone is not an authorization boundary.
An authenticated user visiting another person's share link uses the same
read-only public path.

The alternative of opening the existing private recipe API or Electric shape
would widen access and conflict with session isolation.

### Store sharing independently of recipe content

Keep the token and enabled state in an owner-managed, recipe-associated record,
separate from synchronized recipe fields. Generate a new token when sharing is
enabled after being disabled; repeated enable requests while already enabled
retain the current token. Cascade deletion with the recipe. Authorize every
sharing mutation against the current owner, explicitly report failures, and
serialize simultaneous enable attempts. Keeping sharing separate avoids exposing
the token in recipe synchronization and avoids unnecessary conflicts with recipe
editing and image revisions.

The URL is a bearer capability: anyone who receives it can forward or use it.
Previously issued links stay invalid after re-enablement. Do not log share
tokens; restrict referrer leakage and discourage indexing. These measures do not
make the URL secret after it has been shared.

### Make public reads current and revocable

Resolve the enabled state and current stored recipe on each request. Require the
same enabled token for image reads and return no recipe details for invalid,
disabled, or deleted links. Apply `Cache-Control: no-store` to public page,
data, image, and error responses; ensure this also covers rendered HTML.
Revocation prevents future authorized fetches, not retention of content already
copied, downloaded, or displayed. No live subscription is needed.

### Serve a metadata-free public image

Use a maintained image-processing capability to produce a metadata-free public
representation while leaving the stored original untouched. Verify the chosen
approach against all accepted image formats, including animated inputs, and
fail explicitly rather than falling back to the original if processing fails.
Image responses must remain protected by the share token and enabled state.

### Use the browser print dialog

Provide a print action in the owner's recipe reading view. A print-specific
layout includes the confirmed recipe fields, tags, rating, difficulty, and a
left-aligned image with vertical spacing. It retains visual cues from the
reading view, places the rating and difficulty close to the image, hides the
category, navigation, and interactive controls, and accommodates page breaks.
The browser's print dialog provides physical printing and, where supported,
saving to PDF. A dedicated PDF download or native share flow is outside scope.

## Risks / Trade-offs

- **Previously distributed links stop working** -> Document that re-enabling
  sharing produces a new link which must be shared again.
- **Copied content cannot be recalled** -> Communicate that disabling affects
  subsequent requests, not copies already made.
- **Public traffic and image processing consume resources** -> Bound processing
  and consider deployment-level limits without opening ElectricSQL publicly.
- **Browser print and PDF output varies** -> Validate desktop print preview
  and PDF output, and PDF output with mobile device emulation. Physical mobile
  browsers are not verified; do not promise a PDF destination on every browser.
- **External access depends on deployment** -> Document that the application
  must be reachable by intended recipients; retain existing access controls for
  private services.

## Migration Plan

Generate and apply a database migration with existing recipes unshared by
default. Deploy the application with the migration and verify public routes and
private API isolation. Roll back application code and the schema according to
the deployment's migration procedures; rolling back sharing removes public
access and can invalidate links if their stored records are removed.
