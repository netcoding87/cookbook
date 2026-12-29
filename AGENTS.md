# Agent instructions

This is a living document. Keep it and the README current when architecture,
dependencies, commands, or conventions change.

## Workflow

- Work on a separate feature branch for every feature; do not develop on the
  main branch.
- Use Conventional Commits for all commits.
- Use OpenSpec for feature development: create and maintain the relevant change
  artifacts before implementation, then keep specifications and tasks in sync.
- Follow established standards and existing library features rather than
  introducing unnecessary custom infrastructure.
- Add focused tests for new behavior and run the relevant checks.
- Changes reach `master` through pull requests only. Archive the OpenSpec
  change on the feature branch before the pull request is merged. The CI
  checks `checks`, `unit`, `integration` and `e2e` must pass.
- Dependency updates are maintenance, not features: they need no OpenSpec
  change, but still use their own branch, a pull request, the required CI
  checks and Conventional Commits (`chore(deps)`, `fix(deps)`). Renovate
  (`renovate.json`) proposes them and merges only what that configuration
  allows. A major update that needs code changes beyond the version bump is
  planned like any other change.

## Target architecture

- Rebuild the application with TypeScript, TanStack Start and TanStack DB
  collections backed by PostgreSQL and ElectricSQL.
- Use Chakra UI v3 for the interface and Drizzle for schema migrations, following
  the neighboring checkpad project where appropriate.
- The production Compose configuration must use a standalone PostgreSQL
  instance; local PostgreSQL belongs in the Compose override.
- Local development runs the app on the host with Vite. Compose runs supporting
  services only; the app is deployed separately as a Docker image.
- The production server applies pending migrations at startup through the
  asynchronous Nitro plugin `src/db/migrate-on-start.plugin.ts` (Nitro holds
  requests until it resolved); local development migrates with
  `npm run db:migrate`. The image contains only `.output/` and `drizzle/`:
  keep runtime code bundled by the build, never rely on project
  `node_modules` at runtime.
- Private recipe APIs require authentication; explicitly enabled share links
  allow read-only access to one recipe without authentication.

## Conventions and verification

- Keep Better Auth's required user name equal to the canonical account email;
  any future email-change feature must maintain this invariant.
- Keep recipe IDs distinct even when names are equal. Validate input on the
  server and report persistence and synchronization errors to the user.
- Present page and section failures with the shared `ErrorState` component and
  its three local illustration categories (connection/synchronization,
  unavailable content, unexpected errors). Keep form and action errors inline,
  prefer targeted retries, and warn before any recovery action discards an
  unsaved recipe draft.
- Confirm a successful request with a toast through `notifySuccess`, or
  `notifyPending` for a change stored but not yet synchronized
  (`src/lib/feedback.ts`), never with inline status text. The one shared
  `Toaster` is rendered in `src/routes/__root.tsx`, so a toast fired before a
  navigation stays visible. Failures and texts describing a page state never
  become toasts. Component tests find toasts by text with `findToast()`, which
  waits until the toaster has shown them, and check their absence with
  `queryToasts()` from `src/test/render.tsx`.
- Show a running request on the button that started it with Chakra's
  `loading` state and a `loadingText` naming the action; a button without
  loading text keeps its accessible name through `aria-label`.
- Place the closing actions of a form, section, dialog, or drawer (its final
  action or action group, also when it opens a follow-up dialog) with the
  shared `FormActions` (`src/components/FormActions.tsx`): pass secondary
  actions first and the primary last, so they are right-aligned with the
  primary rightmost from `md` and full width with the primary on top below
  it. Auth cards use `stacked`; an action that changes a dialog's content
  instead of closing it goes in `auxiliary`. Contextual actions within
  content (image or avatar removal, conflict reload, retry in an alert,
  disclosure toggles) stay start-aligned at natural width. `ErrorState`
  actions, the account deletion confirmation's action and the shared
  recipe's call to action stay centered; the recipe
  reading view header keeps its own layout.
- Never show plain loading text. A page waiting for its content shows the
  shared `Loading` spinner (`src/components/Loading.tsx`) with a `label`
  naming what loads; a section inside a displayed page shows a small inline
  spinner with its status text; the recipe overview shows
  `RecipeTileSkeletonGrid` and a lazily loaded field reserves its size with a
  `Skeleton`. Every loading state is a `role="status"`.
- Routes load their code lazily, so a signed-in route that loads code or data
  defines a `pendingComponent` with a labelled `Loading`; never let the
  previous page stay visible under a new URL. Keep the shared navigation
  timing and intent preloading in `src/lib/router-navigation.ts`, and preload
  a likely next route with the `Link` `preload` prop instead of custom code.
- During a synchronization failure, keep already synchronized recipes of the
  verified session readable with a stale warning, and block recipe and sharing
  mutations at both the controls and the mutation entry points until the
  stream recovers. An open recipe form keeps its draft locally editable.
- Scope recipe synchronization to the verified session and prevent authenticated
  shape responses from being stored in browser or intermediary caches.
  `RecipeScopeProvider` in the signed-in shell owns one recipe scope per
  session; signed-in routes read it with `useRecipeScopeContext()` and never
  create their own, so navigation keeps synchronized recipes. Only `dispose()`
  on session end cleans the collection up (idle GC is disabled).
- Keep share tokens out of synchronization and logs, serve shared content with
  no-store and no-referrer policies, and strip metadata from public images.
- Keep the PWA service worker limited to precaching static build assets: no
  runtime caching and no navigation fallback, so authenticated APIs,
  synchronization, and shared-recipe responses are never cached. Regenerate
  the committed icon set with `npm run generate:pwa-assets` after changing
  `public/cookbook.svg`.
- Save recipe and image changes atomically and reject stale edits using the
  recipe revision. Keep original recipe images out of synchronized shapes.
- Recipe imports only prefill an unsaved draft; saving goes through the normal
  recipe save. Offer import sources in the import section above the form on
  `/new` only, and replace the whole draft without merging fields. Add new import sources by producing `ImportedRecipe` data in
  `src/lib/recipe-import/` and reuse its mapper. Fetch external resources only
  through `safeFetch`, which blocks internal addresses at connect time and
  bounds redirects, time, and size. Resolve this instance's share links from
  the database, never over HTTP, and keep links and share tokens out of logs,
  recipe fields, and URLs. Share links of other instances go through the
  JSON-LD page import and never become the recipe source.
- The photo import is optional and enabled only by the `RECIPE_VISION_*`
  configuration. It sends one downscaled, metadata-free photo to a generic
  OpenAI-compatible chat completions endpoint and maps the validated answer
  through `ImportedRecipe`. Never store or log the photo or recognized text,
  and never use the photo as the recipe image. The configured recognition
  endpoint is operator configuration and is the only external request that
  does not go through `safeFetch`; every user-supplied URL still must.
- Shared recipe pages publish schema.org `Recipe` JSON-LD built by
  `src/lib/recipe-structured-data.ts`; keep it to content visible on the
  shared page and serialize it with `serializeJsonLd`.
- Use strict TypeScript and `@/*` aliases for application imports. Follow the
  existing Prettier configuration: single quotes, no semicolons and trailing
  commas.
- Sort JSX props alphabetically, with spread props last. Do not reorder or
  reformat upstream Chakra snippets in `src/components/ui/`.
- Keep applied overview filters and sort order in the overview route's
  validated search parameters (`src/lib/recipe-overview-search.ts`); return
  every known key from `validateSearch` so invalid raw values cannot pass
  through. Navigation back to the overview uses the session-level
  `RecipeOverviewSearchContext`, never a recipe scope.
- Use dnd-kit sortable rows as handles for pointer, touch, and keyboard
  ingredient reordering.
- Co-locate focused Vitest tests with the code they exercise. Before completing
  a change, run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`, and `npm run test:integration` and
  `npm run test:e2e` when the change touches what they cover.

## Test levels

- **Unit** (`npm run test`, `*.test.ts(x)`): pure logic, components and
  server handlers with their dependencies replaced. This is the default
  level; cover green paths and error cases here. Server tests run in Node,
  component tests declare `// @vitest-environment jsdom`.
- **Integration** (`npm run test:integration`, `*.integration.test.ts`):
  only what needs real PostgreSQL or ElectricSQL (authentication flows,
  ownership and persistence, share links, the recipe shape). Each file gets
  its own database cloned from a migrated template, so files never clear
  each other's data; clear only your own file's data in `beforeEach`.
- **End-to-end** (`npm run test:e2e`, `e2e/*.spec.ts`): a few user journeys
  in headless Chromium against the production build (registration, recipe
  create/edit/delete, image, sharing, overview filters). Do not test loading
  states, layout or configuration-dependent details here. Each journey
  registers its own account.
- Integration and end-to-end tests start PostgreSQL, ElectricSQL and Mailpit
  with Testcontainers and need a running Docker. They never read `.env` and
  never touch the Compose services.
- Mock HTTP in unit tests with MSW (`src/test/msw/`); never stub `fetch` or
  start an HTTP server. A request without a handler fails the test.
  Register per-test handlers with `server.use`. Only `safeFetch` tests
  (`fetcher.server`, `image.server`) use a local server, because `safeFetch`
  bypasses the global `fetch`. MSW intercepts on the HTTP level: handlers
  never see client-only options such as `cache`, so assert those with
  `recordFetchCalls` (`src/test/fetch-calls.ts`), which observes `fetch`
  without replacing it, and read a request body in the handler.
- Component tests render with `renderPage` (`src/test/render.tsx`, real
  router and contexts) and get recipes from `createTestRecipeScope`
  (`src/test/recipes.ts`): the real recipe scope with an in-memory stream
  (`stream.upsert`, `remove`, `fail`, `recover`) and MSW handlers for the
  recipe API. Do not mock the router, `@tanstack/react-db` or
  `@/db/collections`. Tests that send files call `stubNodeFormData()`.
- jsdom computes styles for a fixed 1024px viewport and resolves design
  tokens, so component tests check layouts per breakpoint and the tokens a
  component uses with `baseStyle()` and `mdStyle()` (`src/test/styles.ts`),
  not with `getComputedStyle` or `toHaveStyle`. The test setup disables CSS
  animations, because jsdom never fires their events.
- Coverage is reported (`npm run test:coverage`, CI artifacts) without a
  minimum threshold.
- Use `npm run db:seed -- <email>` only with a local PostgreSQL URL and an
  existing user; it adds missing sample recipes without overwriting existing ones.
- Do not edit `src/routeTree.gen.ts` or Drizzle-generated migration metadata by
  hand. Generate and commit schema migrations.
- Keep production `docker-compose.yaml` independent of the local PostgreSQL
  service; `docker-compose.override.yaml` is local only.
- Reference service images by explicit version, never `latest`, and use the
  same version in Compose and `src/test/environment/stack.ts`. Local and test
  PostgreSQL use the major version of the production database in Dokploy;
  Renovate proposes no PostgreSQL major update, so raise it by hand after
  production was upgraded, with a new local volume. Keep the Node
  version only in `volta.node` and the `Dockerfile`; workflows read it from
  `package.json`.
- The CI workflow (`.github/workflows/ci.yml`) runs every test level on pull
  requests and on `master`, and publishes the app image to Docker Hub
  through `deploy.yml` only after all of them passed on the `master` commit.
  Dokploy runs that image separately from Compose. Docker Hub webhook and
  Dokploy settings are managed externally.
- Do not include credentials in commits, logs, or OpenSpec artifacts.
