# Tasks

## 1. Baseline

- [ ] 1.1 Capture headless-browser screenshots of `/new` with photo recognition configured and not configured at a narrow (390px) and a wide (1280px) viewport against a throwaway local stack; verify the screenshots exist as the before reference

## 2. Import entry actions

- [ ] 2.1 Replace the inline link sentence in `RecipeImport` with the muted question "Rezept schon vorhanden?" on its own line and a start-aligned, wrapping row of small outline buttons with icons labelled "Aus Link" and, when photo recognition is configured, "Aus Foto"; keep `aria-label` "Aus Link importieren" / "Aus Foto importieren", `aria-haspopup="dialog"`, the click handlers, and the disabled state while an import runs; verify the existing `RecipeImport` and `RecipePhotoImport` tests pass unchanged
- [ ] 2.2 Add focused tests to `RecipeImport.test.tsx` that the question is its own element, the buttons show the short visible labels with their full accessible names, and only "Aus Link" appears when recognition is not configured; verify the new tests pass

## 3. Integration

- [ ] 3.1 Capture the same screenshots after the change and verify against the spec scenarios that the question and actions do not wrap mid-phrase, the actions fit on one line at 390px, and the layout is the same at 1280px
- [ ] 3.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build` and verify all pass

## Workflow follow-up

- Archive the change on the feature branch with spec sync before merging to `master`.
