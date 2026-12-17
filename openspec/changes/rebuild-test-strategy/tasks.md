# Tasks

## 1. Inventory and baseline

- [x] 1.1 Add `@vitest/coverage-v8` and a `test:coverage` script, run it on the unchanged suite, and verify a baseline summary per directory is recorded in `inventory.md`
- [x] 1.2 Create `inventory.md` in this change with one row per existing test file (tests, duration, mocks, verdict, target, reason) following design D9, and verify every file listed by `find src scripts -name '*.test.*'` has a row
- [x] 1.3 Map each `test-automation`-relevant and existing product spec scenario that is covered only by a file marked split/lift/remove to its planned target, and verify no such scenario is left without a target in `inventory.md`

## 2. Test infrastructure

- [x] 2.1 Add `msw`, `testcontainers` (with the PostgreSQL module) and `@playwright/test` as dev dependencies and verify `npm ci` and `npx playwright install chromium` succeed
- [x] 2.2 Split `vitest.config.ts` into `unit` and `integration` projects with scripts `test`, `test:integration`, `test:all` and `test:coverage` (design D2), and verify `npm run test` runs no `*.integration.test.ts` file
- [x] 2.3 Add the shared MSW server with default happy-path handlers and `onUnhandledRequest: 'error'` to the unit setup, and verify with a focused test that an unhandled request fails the test with its URL
- [x] 2.4 Add the shared render helper in `src/test/` (Chakra provider, router where needed, feedback contexts) and the in-memory recipe collection helper with recordable mutation doubles and sync status control (design D4), adding the smallest provider seam if needed, and verify with a focused component test that `useLiveQuery` reads the in-memory recipes
- [x] 2.5 Add the Testcontainers PostgreSQL `globalSetup` for the integration project (random credentials, logical replication, Drizzle migrations, teardown), and verify `npm run test:integration` starts and removes the container also when a test fails
- [x] 2.6 Verify a test run does not read `.env`: with a local `.env` that enables photo recognition present, integration setup still reports the feature disabled

## 3. Integration level

- [x] 3.1 Remove the `skipIf` guards and `*_TEST_DATABASE_URL` handling from the four integration suites, point them at the global setup, and verify all 29 tests run and pass
- [x] 3.2 Split `src/lib/auth.integration.test.ts` by topic (account and name invariant, passwords and recovery, recipes and ownership, images and revisions, avatar, account deletion, Electric shape filter), and verify the integration test count is unchanged or higher
- [x] 3.3 Move route tests marked "lift" in the inventory (DB-mocked authorization or persistence cases) to the integration level, and verify the inventory rows are marked done
- [x] 3.4 Isolate integration files from each other (own database per file cloned from a migrated template; files that need ElectricSQL opt into the replicated database and use random identifiers), and verify `npm run test:integration` passes in repeated runs with shuffled file and test order

## 4. End-to-end level

- [x] 4.1 Add the Playwright configuration and `e2e/` directory with a `globalSetup` that starts PostgreSQL, pinned ElectricSQL and Mailpit via Testcontainers, migrates, and a `webServer` that builds and starts the production server with an explicit environment (design D6), and verify `npm run test:e2e` with an empty smoke test starts and removes everything
- [x] 4.2 Add the user fixture (fresh confirmed user per journey via auth API and Mailpit, signed in through the API) and verify a smoke test reaches the signed-in overview
- [x] 4.3 Add the registration, email confirmation, sign-in and sign-out journey and verify it passes headless
- [x] 4.4 Add the create, edit and delete recipe journey including live update without reload, and verify it passes headless
- [x] 4.5 Add the recipe image upload journey and verify the image appears in the reading view
- [x] 4.6 Add the share link journey with a fresh unauthenticated context and disabling the link, and verify it passes headless
- [x] 4.7 Add the overview search and filter journey including reload from URL, and verify it passes headless
- [x] 4.8 Add the synchronization outage journey (stop and restart the Electric container) describing the stale warning, blocked editing and recovery; because the app does not detect an ElectricSQL outage today (see inventory, Group 4 notes), mark it `test.fixme` until the separate fix, and verify Playwright reports it as skipped
- [x] 4.9 Configure trace, screenshot and video retention on failure only, and verify a deliberately failing journey produces them in the report directory

## 5. Unit and component rebuild

- [ ] 5.1 Rebuild `RecipesPage.test.tsx` into focused files (overview filters/search/sorting, tiles, reading view, editor form, ingredients and reordering, image, draft guard, sharing, synchronization failure) using the render and collection helpers instead of module mocks for router data, `@tanstack/react-db` and `@/db/collections`, then delete the old file, and verify every inventory row of the old file is marked done and `npm run test` passes
- [ ] 5.2 Rebuild `AuthenticatedApp.test.tsx`: move about-page cases into `AboutPage.test.tsx`, auth form and password cases into their component tests, settings and account deletion into settings tests, keep focused shell tests for session revalidation and recipe exposure, then delete or shrink the old file, and verify inventory rows are done and `npm run test` passes
- [ ] 5.3 Replace hand-written HTTP fakes with MSW handlers in the client files (`AboutPage`, `SignedInRecipes`, `SharedRecipePage`, `PasswordSettings`, `useAvatar`, `collections`) and in server unit tests that call global `fetch` (`-api.electric.recipes`, `recognition-client`), keeping `fetcher.server` and `image.server` on their local server (`safeFetch`), and verify that no unit test file outside these two stubs `fetch` or starts an HTTP server
- [ ] 5.4 Review the remaining component files marked in the inventory (`RecipeImport`, `RecipePhotoImport`, `AvatarEditorForm`, `SharedRecipePage`, `PasswordSettings` and others) for duplicates, implementation-detail assertions and slow waits, apply the verdicts, and verify inventory rows are done
- [ ] 5.5 Review `lib/**`, `routes/-api.*` and remaining unit tests against the inventory and add missing error-case tests found during the review, and verify inventory rows are done
- [ ] 5.6 Check the link import coverage against design D6 (`safeFetch`, parsing and mapping, API handler, draft replacement in the component at unit level; own share links at integration level), add unit tests for any gap found, and verify the inventory lists the covering test for each part
- [ ] 5.7 Run `npm run test:coverage` and record the before/after comparison per directory in `inventory.md` with explanations for notable drops, and verify the unit level wall time is recorded next to the 13.5 s baseline

## 6. Continuous integration and publication

- [ ] 6.1 Add `.github/workflows/ci.yml` with jobs `checks`, `unit`, `integration` and `e2e` on `pull_request` and pushes to `master`, with npm and Playwright browser caching, and coverage and Playwright report artifacts, and verify the workflow passes on the pull request of this branch
- [ ] 6.2 Gate image publication on the test jobs of the same `master` commit (design D8) and verify from the workflow graph that the publish job needs `checks`, `unit`, `integration` and `e2e`
- [ ] 6.3 Verify on a throwaway pull request that a failing unit test marks only the `unit` check as failed and that no image would be published

## 7. Documentation

- [ ] 7.1 Update `AGENTS.md`: test levels and placement rules, MSW and in-memory collection conventions, commands per level, Docker requirement for integration and e2e, pull request workflow, and remove references to `*_TEST_DATABASE_URL`; verify `grep TEST_DATABASE_URL AGENTS.md README.md` finds nothing
- [ ] 7.2 Update the README with how to run each level locally, what CI runs, the coverage report location, the recommendation to pin the ElectricSQL Compose tag to the tested version, and the branch protection checks to require; verify the documented commands run as written
- [ ] 7.3 Run `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, `npm run test`, `npm run test:integration` and `npm run test:e2e` and verify all pass

## Workflow follow-up

- Propose a separate change that detects an ElectricSQL outage (stale warning, blocked changes) and reports a save that reached the database without a raw txid timeout, then enable the `test.fixme` outage journey.

- Configure the `master` ruleset on GitHub to require `checks`, `unit`, `integration` and `e2e` after the first CI run (owner, outside the repository).
- Archive the change on the feature branch and sync specs before merging the pull request.
