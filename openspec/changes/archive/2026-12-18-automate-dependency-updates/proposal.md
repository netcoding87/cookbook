# Proposal

## Why

Dependencies are updated by hand only, so about thirty npm packages, the Node
runtime, service images and GitHub Actions drift behind their releases. The
production Compose file also runs ElectricSQL as `latest`, so production can
change without a commit while the tests pin a fixed version. Automated,
reviewed update proposals keep the project current with little manual work,
and the existing CI gate decides which of them may reach production unattended.

## What Changes

- Introduce Renovate as the dependency update bot through a committed
  repository configuration.
- Propose updates for npm packages, the Node version (Volta and Dockerfile;
  CI workflows read it from `package.json` instead of repeating it), Docker images (Dockerfile, Compose files and the image
  references of the Testcontainers environment) and GitHub Actions, on a
  weekly schedule and only for releases that are at least three days old.
- Merge patch and minor updates of stable packages (version 1.0 or higher)
  automatically once all required checks pass. Major updates, updates of
  pre-1.0 packages and lockfile maintenance (which also moves the
  `nitro-nightly` server build) stay open for manual review.
- Group related packages and the same image used in several places into one
  pull request each, and exclude the legacy application under `legacy/`.
- Pin the production ElectricSQL image to the version the test environment
  already uses instead of `latest`.
- State in `AGENTS.md` that dependency updates are not feature work: they need
  no OpenSpec change but still go through a branch, a pull request, the
  required CI checks and Conventional Commits. Document the update process and
  the required repository settings in the README.

## Capabilities

### New Capabilities

- `dependency-maintenance`: How dependency, runtime and image updates are
  proposed, which of them are merged automatically, which require manual
  review, and how pinned versions stay consistent across production and tests.

### Modified Capabilities

None.

## Impact

- New `renovate.json` in the repository root.
- `docker-compose.yaml`: ElectricSQL image pinned to a version.
- `src/test/environment/stack.ts`: image references become update targets.
- `AGENTS.md` and `README.md`: process and settings documentation.
- External, operator-managed settings: install the Renovate GitHub App for the
  repository and enable "Allow auto-merge". The `master` ruleset stays
  unchanged and the bot gets no bypass.
- Every automatically merged update is published to Docker Hub and deployed by
  Dokploy like any other `master` commit.
