# Tasks

## 1. Pinned images

- [x] 1.1 Pin `electricsql/electric` in `docker-compose.yaml` to the version used in `src/test/environment/stack.ts` (`1.8.1`), and verify with `docker compose config` that the resolved image carries that tag and that the digest matches the current `latest`

## 2. Renovate configuration

- [x] 2.1 Add `renovate.json` with schedule, timezone, release maturity, strict internal checks, semantic commits, labels, dependency dashboard, `ignorePaths` (keeping `**/node_modules/**`, adding `legacy/**`) and platform automerge with squash, as outlined in design.md
- [x] 2.2 Add the automerge rules: `:automergeStableNonMajor`, majors without automerge, lockfile maintenance enabled without automerge, and the TanStack DB group (`@tanstack/react-db`, `@tanstack/electric-db-collection`) with `automerge: false`
- [x] 2.3 Add the package groups (TanStack Router/Start, Vitest, Better Auth, Testcontainers, Node runtime, one group per service image) and a custom regex manager for the image constants in `src/test/environment/stack.ts`; let PostgreSQL image releases without a release timestamp pass the release maturity check
- [x] 2.4 Make the Node release index (`node-version` datasource) the single Node version source: switch every `setup-node` step in `ci.yml` and `deploy.yml` to `node-version-file: package.json`, look up `volta.node` and the Dockerfile's `FROM node:<version>-alpine` through custom regex managers with that datasource, and disable the built-in npm and Dockerfile lookups of `node`; verify with `grep -rn "node-version:" .github/workflows` that no workflow carries its own version
- [x] 2.5 Verify the configuration with `npx --yes --package renovate -- renovate-config-validator --strict`, and run Renovate locally in dry-run mode (`LOG_LEVEL=debug npx --yes renovate --platform=local --dry-run=lookup`) to confirm that `legacy/` is not scanned, that `stack.ts` images, Compose images, the Dockerfile base and Volta's Node version are detected, that Node references and each service image fall into one group, that no Node or PostgreSQL release stays pending for a missing timestamp, and that `nitro` is only moved by lockfile maintenance

## 3. Documentation

- [x] 3.1 Update `AGENTS.md`: dependency updates are maintenance and need no OpenSpec change, but keep branch, pull request, required CI checks and Conventional Commits; images are pinned to explicit versions; verify the wording does not contradict the existing workflow rules
- [x] 3.2 Document in `README.md` the update process (weekly schedule, release maturity, what merges automatically and what needs review, the dependency dashboard) and the operator-managed settings (Renovate App installed, "Allow auto-merge" enabled, no ruleset bypass for the bot), and verify `npm run format` passes

## 4. Verification

- [x] 4.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build`, and run `npm run test:integration` to confirm the test environment still starts with the pinned images

## Workflow follow-up

- Archive the change on the feature branch, then open the pull request against `master`. CI checks `checks`, `unit`, `integration` and `e2e` must pass.
- After the merge, the operator installs the Renovate App and enables "Allow auto-merge". Check that the dependency dashboard issue appears and that the first automerged pull request merges only after all four checks passed.
