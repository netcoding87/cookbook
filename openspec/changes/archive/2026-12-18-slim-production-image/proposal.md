# Proposal

## Why

The application image copies the complete `node_modules` (about 590 MB,
including every development dependency) into the runtime stage, although the
built server in `.output/server` already bundles its code and traces its only
native dependency (`sharp`, about 18 MB). The copy exists only so that the
container start can run `drizzle-kit migrate`. This makes the image large,
slow to pull on every deploy, and exposes development tooling in production.

## What Changes

- Apply pending database migrations from the application server itself at
  startup, using Drizzle's programmatic migrator that the test environment
  already uses, instead of the `drizzle-kit` CLI.
- Hold incoming requests until migrations finished, and stop the process
  when a migration fails, so a deployment never serves an unmigrated schema.
- Serialize concurrent migration runs with a database lock.
- Reduce the runtime stage of the `Dockerfile` to the Node base image, the
  built `.output/` and the `drizzle/` migrations. The container command
  starts the server directly.
- `npm run db:migrate` stays the way to migrate during local development.
  Automatic migration at startup applies to the production build only.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-deployment`: adds requirements that the application applies
  migrations on startup before serving requests, and that the published image
  contains only the built server and its migrations.

## Impact

- `Dockerfile`: runtime stage no longer copies `node_modules`,
  `package*.json`, `drizzle.config.ts` or `src/db/schema.ts`; new command.
- New server startup hook in the application (Nitro plugin) and a migration
  helper with tests.
- `README.md` and `AGENTS.md`: describe startup migration and the image
  contents.
- Deployment: the first start of the new image applies pending migrations as
  before. No operator configuration changes. Image size drops from roughly
  750 MB to roughly 200 MB, most of which is the Node base image.
