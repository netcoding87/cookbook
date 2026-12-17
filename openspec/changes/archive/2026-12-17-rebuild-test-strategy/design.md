# Design

## Context

See proposal.md - Why. Measured state before this change (Vitest 4, one
config, one `npm run test`):

- 69 test files, 663 tests, about 13.5 s wall time; 28 files run in jsdom.
- `RecipesPage.test.tsx` (96 tests, 3237 lines) renders overview, editor and
  reading view in one file with `vi.mock` for the router, `@tanstack/react-db`,
  `@/db/collections` and Jodit; it accounts for about 80 % of jsdom time.
  `AuthenticatedApp.test.tsx` (49 tests, 9 module mocks) also covers about
  page, settings and session revalidation.
- The four `*.integration.test.ts` files (29 tests) are skipped unless
  `AUTH_TEST_DATABASE_URL`, `SHARE_TEST_DATABASE_URL` or
  `RECIPE_ELECTRIC_TEST_URL` point to a hand-provisioned database.
- 13 files fake HTTP by hand: 8 unit files and 2 integration files stub
  `fetch` (`vi.spyOn` or `vi.stubGlobal`), 3 unit files run a local
  `node:http` server.
- No end-to-end tests; the only workflow builds and publishes the image on
  `master` without running any check.

Constraints: AGENTS.md (Vite on host, production Compose without local
PostgreSQL, no custom infrastructure where a library exists, no credentials in
commits or logs, `safeFetch` for user-supplied URLs). The Vite dev server
reads `.env` even when `DOTENV_CONFIG_PATH` is redirected, so test runs must
set every relevant variable explicitly.

## Goals / Non-Goals

**Goals:**

- A pyramid whose bulk is fast, isolated unit and component tests, with a
  thin, deliberate layer of integration and end-to-end tests.
- One command per level that works identically on a developer machine with
  Docker and in GitHub Actions.
- A traceable review: every existing test file has a recorded verdict.

**Non-Goals:**

- Raising coverage for its own sake or enforcing a threshold.
- Visual regression, performance, load or cross-browser testing (Chromium
  only).
- Testing the Docker image or Dokploy deployment itself.
- Changing application behavior; production code changes are limited to
  test seams that the rebuild needs (for example injecting a collection).

## Decisions

### D1 Test levels and boundaries

| Level | Runner / env | Real | Mocked | Location |
|---|---|---|---|---|
| unit (server) | Vitest, node | module under test | DB module, outbound HTTP (MSW) | co-located `*.test.ts` |
| unit (client) | Vitest, jsdom | component, Chakra, router where cheap | HTTP (MSW), recipe data (in-memory collection) | co-located `*.test.tsx` |
| integration | Vitest, node | PostgreSQL, Drizzle, Better Auth, route handlers | SMTP transport, Electric upstream where not needed | co-located `*.integration.test.ts` |
| e2e | Playwright, headless Chromium | built app, PostgreSQL, Electric, Mailpit | nothing in the app; external import sites via a local fixture server | `e2e/` |

Rule of thumb for placing a test: presentation, loading and error states,
validation and branching belong to unit; "does the server enforce X with a
real database" belongs to integration; "can a person complete this task"
belongs to e2e. A behavior is tested on the lowest level that can observe it,
and not repeated above.

Alternative considered: keep a single Vitest project and tag tests. Rejected
because skipping by environment variable is exactly what hid the integration
suites; separate projects make each level an explicit, required run.

### D2 Vitest projects

`vitest.config.ts` defines two projects: `unit` (includes `*.test.ts(x)`,
excludes `*.integration.test.ts`, per-file `@vitest-environment jsdom` stays)
and `integration` (includes `*.integration.test.ts`, node, `globalSetup`
starts PostgreSQL, sequential file execution). Scripts: `test` (unit),
`test:integration`, `test:e2e`, `test:all`, `test:coverage`. The `skipIf`
guards and per-suite `*_TEST_DATABASE_URL` variables are removed.

### D3 MSW for HTTP in unit tests

Use `msw/node` with a shared server in the unit setup file,
`onUnhandledRequest: 'error'`, handlers reset after each test. Default
handlers describe the happy path of each app API the client calls
(`/api/auth/*`, `/api/recipe-import`, `/api/recipe-photo-import`,
`/api/avatar`, `/api/recipe-share`, `/api/about`, `/about/*.json`); tests
override per case with `server.use(...)`. Server-side unit tests use MSW for
outbound calls that go through global `fetch` (for example the Electric proxy
upstream and the recognition client).

`safeFetch` uses its own undici dispatcher with connect-time address checks;
MSW does not intercept that path reliably and the tests must verify the real
connect behavior. `fetcher.server.test.ts` and `image.server.test.ts` (which
fetches through `safeFetch`) therefore keep their local test server.

Alternative considered: keep `vi.spyOn(fetch)`. Rejected because the
hand-written URL switches duplicate routing logic, do not fail on unexpected
requests, and differ per file.

### D4 Recipe data in component tests

Do not mock the ElectricSQL shape protocol in MSW. Components that read
recipes receive a real TanStack DB collection populated in memory through a
test helper (local-only collection options) injected through the existing
recipe scope context, so `useLiveQuery` and the collection run unmodified.
Mutation entry points of the scope are test doubles that record calls and
can resolve, reject or conflict. Synchronization status is set through the
same helper. If the scope cannot be injected today, add the smallest seam
(a provider prop) instead of module mocks.

Real Electric behavior is covered by the integration test of the shape proxy
filter and by the e2e journeys.

### D5 Disposable environment with Testcontainers

Integration `globalSetup` and Playwright `globalSetup` start containers with
`testcontainers`: PostgreSQL 17 (`wal_level=logical`, random password and
port), and for e2e additionally ElectricSQL (pinned image tag) and Mailpit on
a shared network. Setup runs the Drizzle migrations, exports connection data
to the test process only, and teardown removes the containers (Ryuk cleans up
after crashes). The same code runs locally and in GitHub Actions, whose
Ubuntu runners provide Docker.

Alternatives considered: GitHub Actions `services` (CI-only, so local runs
would differ) and a test Compose file (needs orchestration scripts, port
conflicts with the development override). Testcontainers is the established
library for exactly this and keeps one code path.

Each integration file works in its own database, cloned from a migrated
template that is taken before ElectricSQL connects (PostgreSQL clones only
databases without connections). Sharing one database with random
identifiers was the first plan, but the existing suites query whole tables,
delete all users before each test and apply a data migration to every row;
running them in parallel failed intermittently. Cloning costs milliseconds
and keeps future tests free of cross-file assumptions. ElectricSQL
replicates only the main database, so the few files that need real
synchronization opt into it explicitly and must use random identifiers and
clean up after themselves. Sent emails are captured by a nodemailer
replacement in the integration setup.

### D6 End-to-end runtime

Playwright `webServer` runs the production build (`vite build`, then
`node .output/server/index.mjs`) with an explicit environment: container
URLs, generated `BETTER_AUTH_SECRET`, Mailpit SMTP, and every optional feature
variable (`RECIPE_VISION_*`) set to an empty value. Running the built server
tests what ships and avoids `.env` leaking into the run.

Users are created by a fixture: every journey registers a fresh account
through the auth API, confirms it with the link from the Mailpit HTTP API
and signs the browser context in through the API (about 0.3 s), so journeys
never see each other's recipes. Exactly one journey covers registration
through the UI. Journeys run on one worker because the outage journey stops
ElectricSQL for everyone; ElectricSQL is published on a fixed host port so
the address survives a restart, and the journey controls the container
through the Docker CLI.

The link import is not an e2e journey. Its parts are covered below:
`safeFetch` against a real local server, parsing and mapping, the API
handler, and the draft replacement in the component are unit tests; resolving
a share link of this instance depends on the real database query and stays
at integration level. An e2e journey would only repeat that composition and
would require a test-only exception in `safeFetch`'s address policy, which
weakens the protection it is meant to verify. Saving an imported draft uses
the normal recipe save covered by the CRUD journey.

Initial journeys (kept deliberately small):

1. Register, confirm email, sign in, sign out.
2. Create, edit and delete a recipe; changes appear without reload.
3. Recipe image upload is shown in the reading view.
4. Enable a share link, open it in a fresh unauthenticated context, disable
   it, link no longer works.
5. Overview search and filter find a created recipe and survive reload via
   URL.
6. Synchronization outage: stopping Electric shows the stale warning and
   blocks editing; restarting restores it.

Traces, screenshots and video on failure only; uploaded as CI artifacts.

### D7 Coverage

`@vitest/coverage-v8` for the unit and integration projects, text summary in
the job log plus HTML/lcov as artifact, no thresholds. A baseline report is
taken before the rebuild and the before/after numbers per directory are
recorded in the inventory; any notable drop must be explained there.

### D8 CI workflow

New `.github/workflows/ci.yml` on `pull_request` and `push` to `master`, with
jobs `checks` (typecheck, lint, format, build), `unit` (with coverage),
`integration` (with coverage) and `e2e`. Stable job names allow branch
protection to require them. `deploy.yml` becomes a reusable step of the same
pipeline or is triggered with `workflow_run`; in either form the publish job
needs all test jobs to succeed on the same commit. Playwright browsers are
cached; npm uses `setup-node` caching.

### D9 Inventory and rebuild rules

The review is recorded in `inventory.md` in this change: one row per existing
test file with tests, duration, verdict and target. Verdicts: keep, move
(wrong file), split (into focused unit files), lift (to integration or e2e),
remove (duplicate or tests implementation details). Each removed test names
where its behavior is covered instead. Rebuilding follows these rules:

- One component or hook per test file; page-level files only render a page
  with real children and test page-level composition.
- Query by role and accessible name; no assertions on CSS classes or
  internal state objects.
- Prefer `userEvent` over `fireEvent`.
- Shared render helper (Chakra provider, router where needed, recipe scope,
  feedback contexts) in `src/test/`.

Initial assessment (to be completed in the inventory):

| File | Tests | Initial verdict |
|---|---|---|
| `components/recipes/RecipesPage.test.tsx` | 96 | split into overview (filters, search, sorting, tiles), reading view, editor (form, ingredients, image, draft guard), sharing, sync-failure behavior; recipe CRUD, sharing and sync outage also lifted to e2e |
| `components/auth/AuthenticatedApp.test.tsx` | 49 | split: about-page cases move to `AboutPage.test.tsx`, auth forms to `AuthPage`/password tests, settings/account deletion to settings tests, session revalidation and recipe exposure stay as focused shell tests; login, registration and sign-out lifted to e2e |
| `lib/auth.integration.test.ts` | 22 | keep at integration level, split by topic (account, password, recipes, avatar, deletion, electric filter), remove `skipIf` |
| `db/collections.integration.test.ts`, `routes/-api.recipe-share.integration.test.ts`, `lib/recipe-import/share-source.server.integration.test.ts` | 7 | keep, run by default |
| `db/collections.test.ts` | 20 | keep, move fetch stubs to MSW |
| `RecipeImport.test.tsx`, `RecipePhotoImport.test.tsx`, `PasswordSettings.test.tsx`, `AvatarEditorForm.test.tsx`, `SharedRecipePage.test.tsx` | 59 | review for duplicates and slow waits, move network to MSW |
| `lib/**`, `routes/-api.*.test.ts`, `server.test.ts`, `scripts/*` | ~300 | mostly keep; check route tests that mock the DB for cases better served by integration |

## Risks / Trade-offs

- [Behavior silently lost while splitting large files] → inventory with a
  target per test, coverage baseline comparison, and specs scenarios mapped to
  at least one test before removing the old file.
- [E2E flakiness from synchronization timing] → wait on visible UI state
  (Playwright auto-waiting), never fixed sleeps; one retry in CI only;
  journeys own their data.
- [Longer CI time] → jobs run in parallel; unit job stays the fast signal;
  Playwright runs a single browser.
- [Electric `latest` in Compose differs from the pinned test image] → pin
  the test image and note in the README that the Compose tag should be
  pinned to the same version; changing the production tag is out of scope.
- [Testcontainers needs Docker locally] → only integration and e2e need it;
  the unit level stays dependency-free.
- [Pull request workflow is new for the project] → document it in README and
  AGENTS.md; branch protection is set up by the owner.

## Migration Plan

1. Add infrastructure and baseline coverage without touching existing tests.
2. Enable the integration project; existing integration suites must pass.
3. Add e2e journeys.
4. Rebuild unit and component tests file by file, keeping the suite green.
5. Add CI, gate publication, update docs.

Rollback: the change only touches tests, configuration and CI; reverting the
merge restores the previous setup.

## Open Questions

- Exact ElectricSQL image version to pin (latest stable at implementation
  time).
