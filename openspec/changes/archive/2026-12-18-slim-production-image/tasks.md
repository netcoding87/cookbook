# Tasks

## 1. Bundle independence check

- [x] 1.1 Build the app, copy `.output/` and `drizzle/` to a temporary directory outside the repository, start `node .output/server/index.mjs` there against a throwaway PostgreSQL and ElectricSQL, and verify registration, recipe save, image upload and opening a share link work without the project `node_modules`; record any missing module and fix its bundling before continuing

## 2. Startup migration

- [x] 2.1 Add a server migration helper that takes a dedicated connection, holds a PostgreSQL advisory lock, runs `migrate()` from `drizzle-orm/node-postgres/migrator` on `drizzle/`, releases lock and connection, and on failure logs the message without the connection string and calls the injected exit handler; cover waiting, success and failure in co-located unit tests with injected fakes
- [x] 2.2 Register an asynchronous Nitro server plugin through `nitro({ plugins })` (production build only) that returns the helper's promise, so Nitro gates every request until migration resolved; verify with a unit test that the plugin's promise stays pending until migration resolves and that the plugin does nothing in development
- [x] 2.3 Add an integration test that runs the helper twice concurrently against a fresh unmigrated database and verifies every migration is recorded once and both runs succeed, with `npm run test:integration`

## 3. Image

- [x] 3.1 Reduce the `Dockerfile` runtime stage to `.output/` and `drizzle/` with `CMD ["node", ".output/server/index.mjs"]`, and verify with `docker build` that the image builds and with `docker run --rm <image> ls /app` that it contains no `node_modules`, `package.json` or `src`
- [x] 3.2 Start the built image against throwaway PostgreSQL and ElectricSQL with an empty database, and verify it applies all migrations, serves the app, processes an uploaded image, and that a broken migration makes the container exit non-zero with a log line naming the failure; compare the image size with the previous image and note both

## 4. Documentation

- [x] 4.1 Update `README.md` (Dockerfile description, production deployment and migration sections: migrations run at server start in production, `npm run db:migrate` for local development) and `AGENTS.md` (startup migration and minimal image), and verify `npm run format` passes

## 5. Verification

- [x] 5.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build`, `npm run test:integration` and `npm run test:e2e`, and verify all pass

## Workflow follow-up

- Archive the change on the feature branch, then open the pull request against `master`. CI checks `checks`, `unit`, `integration` and `e2e` must pass.
- After the deploy, check in the Dokploy logs that the new container started, reported the migration result and serves the app.
