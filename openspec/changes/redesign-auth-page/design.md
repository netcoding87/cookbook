# Design

## Context

The root document already wraps the entire application in Chakra UI and
next-themes providers. Authentication currently renders sign-in, registration,
and verification states in one component; the signed-in application separately
renders recipe and account controls. Primary actions explicitly use green in
both authentication and recipe screens. See the proposal for motivation.

## Goals / Non-Goals

**Goals:**

- Reuse the shared provider for consistent appearance across session changes.
- Preserve existing authentication behavior and accessibility while changing
  the presentation.
- Make the image replaceable as a local asset without introducing a runtime
  dependency on an image host.

**Non-Goals:**

- Synchronizing appearance preferences across devices or storing them in user
  accounts.
- Introducing an image upload interface or changing authentication APIs.

## Decisions

### Responsive authentication shell

Use a full-height responsive layout with a constrained form region on the left
and a cover-cropped image on the right, inspired by the supplied screenshot.
Hide the image at small widths; allow the form region to scroll when
registration or verification content exceeds the viewport. Keep the existing
form labels, error feedback, password requirements, and social login actions.
Use the same shell for verification so appearance controls remain available.
This keeps the mobile experience usable without duplicating authentication
logic; stacking a large image above the form would push controls off screen.

### Locally replaceable image

Bundle the [supplied food image](https://images.unsplash.com/photo-1466637574441-749b8f19452f?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D)
as a local static asset, such as `public/login-image.jpg`, and document its
exact replacement path and expected format. Treat it as decorative. The user
has confirmed the right to use the provided image. A remote URL or upload UI
would add availability, privacy, or operational complexity without being
necessary for the requested workflow.

### Shared appearance selection

Use the existing next-themes provider and its selected `theme` value, rather
than only the resolved light/dark value, to expose system, light, and dark.
Set the system default explicitly and retain browser-local persistence and
live OS preference updates. Render an accessible icon-triggered menu on
authentication and in the signed-in interface, sharing the same provider.
Place the authentication trigger at the top right of the form panel. Handle
server-rendering and hydration without showing an incorrect selected value;
preserve any valid previously stored choice. This avoids a new account
preference or a custom persistence mechanism.

### Shared terracotta primary palette

Use Chakra UI v3 theming and semantic color-palette tokens for a cohesive
terracotta primary color in both modes. Update existing explicitly green
primary actions, including recipe creation, to use that palette. Keep
destructive red and success feedback semantic rather than recoloring them.
Check text, focus, and interaction contrast in both modes. A shared palette
avoids individually hard-coded button colors drifting across the application.

## Risks / Trade-offs

- Long registration content on short screens can overflow a fixed shell ->
  support vertical scrolling and test narrow, short viewports.
- System preference and stored theme are unavailable during server rendering
  -> use hydration-safe controls and verify initial rendering and transitions.
- A bundled image requires a rebuild or redeployment when replaced -> document
  the path, format, and deployment step.
- Terracotta may fail contrast in a mode or interaction state -> validate
  semantic foreground, hover, and focus colors in both modes.

## Migration Plan

Deploy the new static asset and application together; no database migration is
needed. Existing browser theme choices remain respected. Roll back by deploying
the previous application version.
