# Design

## Context

- `Dockerfile` builder stage: `npm ci` (all dependencies) and `npm run build`.
  Runtime stage: copies `package*.json`, the complete `node_modules`,
  `drizzle.config.ts`, `drizzle/`, `src/db/schema.ts` and `.output/`, and
  starts with `npm run db:migrate && exec node .output/server/index.mjs`.
- `.output/server` is self-contained: Nitro bundles application code and
  dependencies and traces native packages into `.output/server/node_modules`
  (`sharp`, `@img/*`, `detect-libc`, `semver`).
- `drizzle-kit migrate` needs `drizzle-kit`, `pg` and `dotenv`, which is the
  only reason the runtime stage carries the dependency tree.
- `src/test/environment/stack.ts` already migrates with
  `migrate()` from `drizzle-orm/node-postgres/migrator`.
- The production server is also what the end-to-end tests start
  (`node .output/server/index.mjs` in `playwright.config.ts`), against a
  database the global setup has already migrated.
- Dokploy runs a single application instance and restarts a container that
  exits.

## Goals / Non-Goals

**Goals:**

- Runtime image without project `node_modules`, with startup migration inside
  the server process.
- No request is answered against an unmigrated schema.

**Non-Goals:**

- Changing how migrations are generated (`drizzle-kit generate` stays).
- Changing local development: `npm run db:migrate` stays manual.
- Distroless or non-Alpine base images, non-root user, multi-arch builds.

## Decisions

### Migrate inside the server with Drizzle's programmatic migrator

A server startup plugin calls `migrate()` from
`drizzle-orm/node-postgres/migrator` with `migrationsFolder` resolved from the
working directory (`drizzle/`). The migrator and `pg` are bundled by Nitro like
the rest of the server, so the runtime needs no `node_modules` for it.

Alternatives:
- A separate migration package with its own manifest and lockfile in the image
  (about 40 to 60 MB). Rejected because it adds a second manifest to maintain
  and keeps a CLI tool in production.
- `npm ci --omit=dev` and moving `drizzle-kit` and `dotenv` to dependencies.
  Rejected because it still ships all runtime packages that Nitro already
  bundled.
- A separate migration container or Dokploy pre-deploy command. Rejected
  because it moves deploy logic out of the repository into operator settings.

### Gate requests with Nitro's asynchronous plugins

The plugin is registered with `nitro({ plugins: [...] })` in `vite.config.ts`
and returns the migration promise. Nitro v3 treats a plugin that returns a
promise as asynchronous: it gates every request on `app.ready` until all
asynchronous plugins resolved (`initAsyncPlugins`). Requests arriving during
migration therefore wait instead of failing, without a custom request hook.
On failure the helper logs the error message (never the connection string)
and exits the process with a non-zero code. Dokploy then reports the failed
deployment and restarts.

Alternative: a custom `request` hook that awaits a stored promise. Rejected
because Nitro already provides exactly this gate.

### Serialize with a PostgreSQL advisory lock

The migration runs on one dedicated connection that first takes
`pg_advisory_lock` with a fixed application key and releases it afterwards.
Drizzle's migrator has no lock of its own, so two instances starting at once
(rolling deploy, manual scale-up) would otherwise race on the same migration.
The connection is closed after migrating and does not join the application
pool.

### Production build only

The plugin migrates only in the production build (Nitro's `import.meta.dev`
is false).
The Vite development server keeps today's manual `npm run db:migrate`, so a
developer switching branches with diverging schemas is not migrated
unexpectedly.

### Testable migration helper

The lock, migration and failure handling live in a small server module
(`src/db/migrate-on-start.server.ts` or similar) that takes the migrator and
the exit handler as parameters. The Nitro plugin only wires it up. Unit tests
cover waiting, success and failure with injected fakes. An integration test
runs it twice concurrently against a real database.

### Runtime stage contents

```
FROM node:<version>-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.output ./.output
COPY --from=builder /app/drizzle ./drizzle
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
```

Builder and runtime keep the same base image, so the `sharp` binaries traced
for Alpine (musl) in the builder match the runtime.

## Risks / Trade-offs

- [The server silently depends on a package that Node currently resolves from
  `/app/node_modules` as a fallback, not from the bundle or the traced
  `node_modules`] → Run the built server from a directory without project
  `node_modules` and exercise registration, recipe save, image upload and
  sharing before switching. Then run the image itself against throwaway
  services.
- [A long migration delays the first response] → Requests wait instead of
  failing. Migrations in this project are small.
- [A failing migration causes a restart loop] → Same behavior as today, where
  `npm run db:migrate` failing also stops the container. The log names the
  failure.
- [The e2e server now also runs startup migration] → The database is already
  migrated, so it is a no-op and confirms the up-to-date path in CI.

## Migration Plan

1. Merge through a normal pull request. CI publishes the new image and
   Dokploy deploys it.
2. The first start applies pending migrations, if any, then serves requests.
3. Rollback: redeploy the previous image tag or revert the commit. Migrations
   already applied stay applied, as they would with the old image.
