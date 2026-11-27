# Proposal

## Why

The existing Electron application is based on outdated infrastructure. An
independent rebuild provides a maintainable foundation for future recipe
management.

## What Changes

- **BREAKING**: The existing application is moved unchanged to `legacy/`; a
  new web application is created in the project root.
- Recipes with names and unique IDs can be displayed, created, and deleted;
  duplicate names are allowed.
- PostgreSQL, ElectricSQL, and TanStack DB provide persistent and synchronized
  data. PostgreSQL runs in Docker locally and externally in deployment.
- OpenSpec, agent rules, and development documentation describe the workflow.

## Capabilities

### New Capabilities

- `recipe-management`: Display, create, and delete recipes.
- `application-deployment`: Local operation and deployment with an external database.

### Modified Capabilities

None.

## Impact

New TypeScript project with TanStack Start, TanStack DB, ElectricSQL, Drizzle,
PostgreSQL, and Chakra UI. The first version has no authentication and must not
be deployed publicly without protection. Migrating existing data and editing
recipes are not part of this change.
