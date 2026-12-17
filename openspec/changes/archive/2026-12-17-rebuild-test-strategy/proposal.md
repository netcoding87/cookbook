# Proposal

## Why

The test suite has grown into an inverted pyramid. A few very large page-level
jsdom files (`RecipesPage.test.tsx`, `AuthenticatedApp.test.tsx`) mock away the
router, the recipe collection, and the network, so they are slow and tightly
coupled to implementation details, yet they cannot catch real integration
faults. The suites that do exercise real PostgreSQL are skipped unless
someone provisions a database by hand, there are no browser end-to-end tests,
and no pipeline runs any tests before the image is published. Defects in
authorization, synchronization, or core recipe flows can therefore reach
production unnoticed.

## What Changes

- Review the whole existing test inventory risk-based and record a verdict per
  test file (keep, move, split, lift to integration or end-to-end, remove) with
  a reason, so no coverage is dropped silently.
- Establish three test levels with clear responsibilities:
  - fast unit and component tests, backend and frontend separated, with
    network requests mocked through MSW and recipe data provided by an
    in-memory collection instead of module mocks;
  - targeted integration tests of server handlers against a real, freshly
    migrated PostgreSQL without a browser;
  - a small set of end-to-end journeys in a headless browser against the
    production build and a real supporting stack.
- Provide a disposable test environment (PostgreSQL with logical replication,
  ElectricSQL, Mailpit) that starts and stops automatically, locally and in
  CI, with throwaway credentials and no dependency on `.env`.
- Rebuild the oversized page-level test files into focused tests, replace
  hand-written `fetch` stubs with MSW, and remove tests that are duplicated or
  test the wrong level.
- Report test coverage, starting with a baseline taken before the rebuild and a
  comparison afterwards, without enforcing a minimum threshold.
- Add a GitHub Actions workflow that runs static checks, unit and component
  tests, integration tests, and end-to-end tests on every pull request and on
  every push to `master`.
- **BREAKING** (workflow): Publish the Docker image only after all test levels
  passed for the pushed `master` commit. Changes reach `master` through pull
  requests; branch protection is configured by the repository owner outside
  the repository.
- Update `AGENTS.md` and the README with the test levels, commands, and the
  pull request workflow.

## Capabilities

### New Capabilities

- `test-automation`: test levels and their responsibilities, the disposable
  test environment, coverage reporting, and the continuous integration checks
  that run on pull requests and before publication.

### Modified Capabilities

- `application-deployment`: the image publication requirement changes so that
  the image is published only after all automated test levels passed.

## Impact

- Tests: every existing `*.test.ts(x)` file is reviewed; the large page-level
  files and `src/lib/auth.integration.test.ts` are split; the four
  `*.integration.test.ts` suites run by default in the integration level.
- New dev dependencies: `msw`, `@playwright/test`, `testcontainers` (with its
  PostgreSQL module), `@vitest/coverage-v8`.
- Configuration: `vitest.config.ts` gains separate unit and integration
  projects; new Playwright configuration and an end-to-end test directory;
  new npm scripts for each level and for coverage.
- CI: new test workflow; `.github/workflows/deploy.yml` publishes only after
  the test jobs succeed.
- Process: development moves from local merges into `master` to pull
  requests; the archive-before-merge step happens on the feature branch.
- No application runtime behavior, API, or schema changes are intended.
