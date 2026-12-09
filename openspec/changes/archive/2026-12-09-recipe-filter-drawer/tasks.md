# Tasks

## 1. Drawer and filter state

- [x] 1.1 Replace the expandable panel with a responsive Chakra drawer and
  vertically grouped filters; verify the footer actions remain visible while
  scrolling on narrow and wide viewports.
- [x] 1.2 Separate draft and applied filters, including apply, dismissal, drawer
  reset, and the existing immediate no-results reset; update focused UI tests
  to verify each path, applied count, reopening, and existing matching behavior.

## 2. Long filter groups

- [x] 2.1 Add expandable category and tag lists with five initial options and
  visible selected options; test the five-option boundary, expansion,
  collapsing, selection beyond the limit, and changing synchronized tags.

## 3. Integration verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`; resolve failures caused by the change.
- [x] 3.2 Verify keyboard interaction, focus handling, dismissal, scrolling, and
  responsive footer visibility in a browser.
