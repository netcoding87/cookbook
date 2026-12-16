# Tasks

## 1. Baseline

- [x] 1.1 Capture headless-browser screenshots of `/new` with photo recognition configured and not configured at a narrow (390px) and a wide (1280px) viewport against a throwaway local stack; verify the screenshots exist as the before reference

## 2. Import entry layout

- [x] 2.1 In `RecipeImport`, wrap the question "Rezept schon vorhanden?" in a span that is block below `md` and inline from `md`, and give both import links `whiteSpace="nowrap"`; keep the links, their wording, `aria-haspopup="dialog"`, the click handlers, and the disabled state; verify the existing `RecipeImport` and `RecipePhotoImport` tests pass unchanged
- [x] 2.2 Add a focused test to `RecipeImport.test.tsx` that the question is its own element with the block-below-`md` layout and that the import links do not wrap internally; verify the new test passes

## 3. Integration

- [x] 3.1 Capture the same screenshots after the change and verify against the spec scenarios that the question stands on its own line with the links on one line below it at 390px, and that the single line is unchanged at 1280px
- [x] 3.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify all pass

## Workflow follow-up

- Archive the change on the feature branch with spec sync before merging to `master`.
