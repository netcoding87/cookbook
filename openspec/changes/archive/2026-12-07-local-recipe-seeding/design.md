# Design

## Context

The local application uses PostgreSQL and authenticates users before exposing
their recipes. Migrations initialize the schema but do not create an account.
The existing seed implementation in the reading-view worktree is uncommitted
and can be transferred into this independent change.

## Goals / Non-Goals

**Goals:**

- Make repeatable local sample data independent of the reading-view change.
- Prevent accidental remote connections and partial seed operations.

**Non-Goals:**

- Creating accounts, changing the database schema, or seeding production.
- Refreshing or overwriting edited sample recipes.
- Adding sample images or changing image storage.

## Decisions

### Select an existing owner

Accept an email argument and resolve it against the user table. This respects
the application's ownership model without creating credentials or accounts.
Creating a fixed development account would introduce unrelated authentication
behavior and potentially unsafe credentials.

### Restrict the connection before use

Load the configured database URL, accept only PostgreSQL URLs with localhost or
loopback hosts and reject query parameters. This reduces accidental remote
writes and prevents connection options from overriding the checked host.
An unrestricted seed command or a confirmation prompt provides weaker
protection.

### Use stable per-user sample identities

Derive recipe IDs deterministically from the user ID and stable sample keys.
Insert missing records without updating existing ones, and reject ownership
conflicts. This avoids schema changes or ambiguous matching by recipe name;
deleting a sample allows it to be restored.

### Use varied sample details

Give the ten samples a mix of quantities, units, portions, times, tags, and
other optional details, including some absent values. Keep their stable keys
unchanged and omit images so the views exercise the existing placeholder.
Existing seeded recipes are not updated by this change; deleting a sample and
rerunning the command recreates it with the current sample details.

### Use a single database transaction

Resolve the user and insert all recipes in one transaction, rolling back on
failure. Use parameterized queries and report errors without connection
credentials. Independent inserts could otherwise leave a partially seeded
dataset.

## Risks / Trade-offs

- Loopback validation cannot prove which database server is reachable through a
  local tunnel. Developers must still verify their local database configuration.
- Deterministic identifiers must remain stable across runs; changing sample
  keys would cause additional recipes. Treat keys as persistent identifiers.
- A fresh installation needs registration before seeding. Document the order
  explicitly in getting started.

## Migration Plan

No schema migration or automatic seed is required. Developers opt in after
running existing migrations and creating an account. Removing the command does
not remove previously seeded recipes.
