# Tasks

## 1. Sharing state

- [x] 1.1 Add separate recipe sharing state and generate a migration; verify
  existing recipes remain unshared and sharing records cascade on deletion.
- [x] 1.2 Implement owner-authorized enable and disable operations with a new
  random token on re-enablement; test unauthorized requests, concurrent
  enablement, failure reporting, and permanent invalidation of prior links.
- [x] 1.3 Add sharing controls and link copying to the owner reading view,
  separated from recipe content, with an integrated copy button and a fully
  visible success toast; test the displayed state, copy behavior, and errors.

## 2. Public recipe and image access

- [x] 2.1 Implement token-scoped read-only access to the current saved recipe;
  test anonymous and signed-in visitors, missing or disabled links, deletion,
  owner isolation, and protection of private APIs and synchronization.
- [x] 2.2 Provide metadata-free public images without changing stored originals;
  test supported formats, image replacement and removal, disabled links, and
  processing failures without an original-image fallback.
- [x] 2.3 Add the public reading route and reuse appropriate recipe display
  components; test that all saved details appear without account or mutation
  controls and reload shows saved edits.
- [x] 2.4 Apply and test no-store, indexing, referrer, and token-handling
  protections for public HTML, data, image, and error responses.
- [x] 2.5 Document link behavior, re-enabling effects, image metadata handling, and
  deployment reachability; verify the documentation matches the implemented flow.
- [x] 2.6 Use the application layout and theme selector for the public recipe
  view without account, navigation, print, edit, delete, or sharing controls;
  use the recipe name as its main heading and test the system default and theme
  selection.

## 3. Printing

- [x] 3.1 Add the owner print action and cooking-oriented print layout, with
  left-aligned image and vertical spacing, tags, rating, difficulty close to
  the image, and reading-view visual cues; test the fields and print dialog.
- [x] 3.2 Check desktop print preview and PDF output, and PDF output with mobile
  device emulation, including multi-page recipes and images; document browser PDF
  availability and the lack of verification on physical mobile devices.

## 4. Integration verification

- [x] 4.1 Exercise sharing, editing, reloading, disabling, re-enabling, deleting,
  and printing end to end; verify authorization and cache behavior throughout.
- [x] 4.2 Run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`; resolve failures caused by this change.
