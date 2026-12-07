# Proposal

## Why

Local development needs representative recipes without manually entering
each one. A repeatable seed command makes the sample data easy to create
without changing existing recipes.

## What Changes

- Add a local-only command that creates ten sample recipes for an existing
  user selected by email.
- Give the sample recipes varied quantities, units, portions, times, tags,
  and optional details so they exercise the recipe views.
- Preserve existing sample recipes and restore missing ones on repeated runs.
- Document the optional command in the local getting-started instructions,
  including the prerequisite of an existing account.

## Capabilities

### New Capabilities

- `local-recipe-seeding`: Safely populate a local database with reusable,
  user-owned sample recipes.

### Modified Capabilities

None.

## Impact

- Development command, recipe seed data and focused tests.
- Package scripts and local setup documentation.
- No production database, authentication, or schema changes.
- No sample images; recipes use the existing image placeholder.
