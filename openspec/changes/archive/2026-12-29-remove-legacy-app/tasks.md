# Tasks

## 1. Remove the legacy application

- [x] 1.1 Delete `legacy/` and the empty untracked `electron/` and `packages/` leftovers, and verify `git ls-files legacy` lists nothing
- [x] 1.2 Remove the `legacy` exclusions from `.prettierignore`, `.dockerignore`, `eslint.config.js` and `renovate.json`, and verify `npm run lint`, `npm run format` and `npx --yes --package renovate -- renovate-config-validator --strict` pass

## 2. Documentation

- [x] 2.1 Remove the legacy references from `README.md` and `AGENTS.md`, and verify `grep -ri legacy README.md AGENTS.md` finds no reference to the previous application

## 3. Verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build`, and verify all pass

## Workflow follow-up

- Archive the change on the feature branch before the pull request is merged.
