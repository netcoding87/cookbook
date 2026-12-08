# Tasks

## 1. Illustrations and shared presentation

- [x] 1.1 Select suitable unDraw illustrations, confirm their license, apply a
  terracotta accent, and bundle them locally; verify that all three assets load
  without third-party requests.
- [x] 1.2 Compose a responsive, accessible empty-state presentation with
  Chakra UI; verify that illustrations are decorative and headings, text, and
  optional actions remain accessible.

## 2. Recipe overview

- [x] 2.1 Add the empty-collection state and creation action; verify in a focused
  component test that the action opens the existing creation route.
- [x] 2.2 Add the no-filter-results state and reuse the existing reset behavior;
  verify in a focused component test that all filter groups clear and saved
  recipes reappear.
- [x] 2.3 Preserve loading and synchronization-error handling; verify in focused
  component tests that neither is presented as an empty result.

## 3. Shared recipe

- [x] 3.1 Distinguish unavailable links from other failures and show the
  illustrated state without an action; verify 404 and non-404 behavior in
  focused component tests.
- [x] 3.2 Verify existing shared-recipe access and privacy tests still pass and
  that no recipe content or image is disclosed for unavailable links.

## 4. Integration verification

- [x] 4.1 Run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`; resolve failures caused by this change.
- [x] 4.2 Check the three states at narrow and wide viewport sizes and in the
  light theme; confirm that the user will manually review dark mode after
  implementation.
