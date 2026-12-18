# Design

## Context

- One npm manifest in the repository root (`package.json`, `package-lock.json`).
  `legacy/` holds the previous app with its own Yarn/Lerna manifests.
- Node `24.12.0` appears in seven places: `volta` in `package.json`, four
  `setup-node` steps in `ci.yml`, one in `deploy.yml`, and both stages of the
  `Dockerfile`.
- Images: `node:24.12.0-alpine` (Dockerfile), `electricsql/electric:latest`
  (`docker-compose.yaml`), `postgres:17-alpine` and `axllent/mailpit:v1.27.4`
  (`docker-compose.override.yaml`), and `electric:1.8.1`, `postgres:17-alpine`,
  `mailpit:v1.27.4` as TypeScript string constants in
  `src/test/environment/stack.ts`. On Docker Hub `latest` and `1.8.1` of
  ElectricSQL currently share a digest, so pinning changes nothing at runtime.
- `nitro` is aliased to `npm:nitro-nightly@latest` and only moves when the
  lockfile is refreshed. `@tanstack/react-db` and
  `@tanstack/electric-db-collection` are pinned exactly at 0.x versions.
- The repository is public. The `master` ruleset requires a pull request,
  zero approvals and the checks `checks`, `unit`, `integration` and `e2e`.
  "Allow auto-merge" is currently disabled. A merge to `master` publishes
  `latest` to Docker Hub, and Dokploy deploys it.

## Goals / Non-Goals

**Goals:**

- One committed Renovate configuration that implements the
  `dependency-maintenance` spec.
- Automerge decided by Renovate rules and enforced by the existing ruleset,
  without new workflows.

**Non-Goals:**

- Applying the currently outstanding major updates (TypeScript 7, ESLint 10,
  Vitest 5, MSW 3 and others). Renovate will propose them, and each is merged
  or planned on its own.
- Shrinking the application image (separate change `slim-production-image`).
- Pinning GitHub Actions or images by digest.

## Decisions

### Renovate instead of Dependabot

Renovate covers what Dependabot cannot express here: custom regex managers for
image strings in `stack.ts`, one grouped pull request for the Node version
across Volta, workflows and Dockerfile, lockfile maintenance for the
`nitro-nightly` alias, built-in automerge rules and a dependency dashboard. It
runs as the free hosted GitHub App for public repositories, so no workflow or
token has to be maintained in the repository.

### Configuration outline

`renovate.json` in the repository root, roughly:

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": [
    "config:recommended",
    ":semanticCommits",
    ":automergeStableNonMajor",
    ":dependencyDashboard"
  ],
  "timezone": "Europe/Berlin",
  "schedule": ["before 6am on monday"],
  "minimumReleaseAge": "3 days",
  "internalChecksFilter": "strict",
  "platformAutomerge": true,
  "automergeType": "pr",
  "automergeStrategy": "squash",
  "prHourlyLimit": 0,
  "labels": ["dependencies"],
  "ignorePaths": ["**/node_modules/**", "legacy/**"],
  "lockFileMaintenance": { "enabled": true, "automerge": false },
  "customManagers": [ "... Testcontainers images in stack.ts ..." ],
  "packageRules": [ "... groups, see below ..." ]
}
```

The exact rules are written and validated during implementation. Key points:

- **Automerge boundary.** `:automergeStableNonMajor` enables automerge for
  minor and patch updates whose current version is not `0.x`. Majors keep
  Renovate's default (no automerge). `lockFileMaintenance.automerge: false`
  keeps lockfile refreshes, and thereby `nitro-nightly`, manual.
- **TanStack DB group.** `@tanstack/react-db` and
  `@tanstack/electric-db-collection` form one group with `automerge: false`.
  This is already implied by `0.x`, but it stays explicit for when they reach
  1.0, because sync behavior depends on both moving together.
- **Other groups:** `@tanstack/react-router` with `@tanstack/react-start`,
  `vitest` with `@vitest/*`, `better-auth` with `@better-auth/*`,
  `testcontainers` with `@testcontainers/*`, the Node runtime (`volta.node`
  and the Dockerfile base, see below), and one group per
  service image (ElectricSQL, PostgreSQL, Mailpit) across Compose and
  `stack.ts`.
- **Test environment images.** A custom regex manager matches the
  `*Image = '<name>:<tag>'` constants in `src/test/environment/stack.ts` with
  the `docker` datasource. Combined with the per-image groups, Compose and
  test references move in one pull request.
- **Release maturity.** `minimumReleaseAge: 3 days` with
  `internalChecksFilter: strict` keeps branches from being created before the
  waiting time ends, so withdrawn releases never appear as pull requests.
  Renovate requires a release timestamp for this check. It reports none for
  the floating PostgreSQL tags (`17-alpine`), so the PostgreSQL group uses
  `minimumReleaseAgeBehaviour: timestamp-optional`. Otherwise its majors
  would never be proposed. They stay manual. For Node, see below.
- **Ignored paths.** `config:recommended` ignores `**/test/**` and similar
  directories, which would hide `src/test/environment/stack.ts`. The explicit
  `ignorePaths` replaces that list with `**/node_modules/**` and `legacy/**`.

### The Node release index as the single Node version source

Renovate requires a release timestamp for the waiting time. A local dry run
showed that the built-in lookups provide none for Node: neither the
`setup-node` lookup (GitHub releases) nor the Docker Hub `node` image tags,
with or without the `-alpine` suffix. All Node updates would stay pending
forever, or, if Node were exempted, move without any waiting time.

The official Node release index (Renovate datasource `node-version`, from
nodejs.org) does carry release dates. Therefore:

- Every `setup-node` step reads the version from `package.json`
  (`node-version-file: package.json`, which uses `volta.node`), so the
  workflows carry no version of their own.
- Two custom regex managers look up `volta.node` and the
  `FROM node:<version>-alpine` lines of the Dockerfile in the release index.
  The built-in npm and Dockerfile lookups of `node` are disabled.
- The Node group then consists of `volta.node` and both Dockerfile stages.
  They share one datasource, one release date and one version, and wait the
  same three days.

Alternative: Docker Hub as the source for all three references. Rejected
because Renovate reports no timestamps for the official `node` image tags.
The release index does not prove that the Alpine image exists, but after the
three-day wait it practically always does. If it does not, the image build in
the `checks` job fails and the update is not merged.

### Platform automerge with the existing ruleset

With `platformAutomerge`, Renovate turns on GitHub's native auto-merge for
eligible pull requests, and GitHub merges once the four required checks pass.
The ruleset stays the single gate. Renovate gets no bypass actor. Alternative:
Renovate merges on its next run after green checks. Rejected because it is
slower and duplicates what the ruleset already enforces. Squash keeps one
Conventional Commit per update on `master`.

### Weekly schedule

Pull requests are created on Monday morning only. Automerge itself runs at any
time, so a pull request merges as soon as its checks pass. Batching limits CI
runs and production deploys to one window per week. `prHourlyLimit: 0` lets the
whole weekly batch open inside that window. The default concurrent limit keeps
the queue bounded.

### Process exemption in AGENTS.md

Dependency updates are maintenance, not features. `AGENTS.md` states that
they need no OpenSpec change but keep branch, pull request, required checks
and Conventional Commits. A major update that needs code changes beyond the
version bump is planned like any other change.

### No config validation job in CI

The Renovate App reports an invalid configuration in an issue and stops
updating, and the configuration is validated locally with
`renovate-config-validator` when it changes. A CI job would add a fifth check
outside the required set and install the full Renovate package on every run.

## Risks / Trade-offs

- [An automerged runtime update breaks production behavior not covered by
  tests] → Three-day release maturity, all four test levels as gate, small
  weekly batches, revert through a normal pull request.
- [A compromised package release is merged automatically] → The release
  maturity window covers most yanked malicious releases. Majors, 0.x packages
  and lockfile refreshes stay manual.
- [Grouped Node update touches the image base and CI at once] → One pull
  request keeps them consistent. A mismatch would be worse than a combined
  change.
- [Auto-merge stays disabled in the repository settings] → Renovate leaves
  pull requests open. The README documents the required setting.
- [GitHub Actions use major tags (`@v4`), so their updates are always majors] →
  They stay manual, which is acceptable for low-frequency CI updates.

## Migration Plan

1. Merge the configuration and the ElectricSQL pin through a normal pull
   request.
2. Operator installs the Renovate App for the repository and enables "Allow
   auto-merge".
3. Renovate opens the dependency dashboard and proposes updates in the next
   Monday window.

Rollback: uninstall the app or set `"enabled": false` in `renovate.json`.
Already merged updates are reverted like any other commit.
