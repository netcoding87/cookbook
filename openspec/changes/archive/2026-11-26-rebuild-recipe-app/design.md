# Design

## Context

The legacy application is used only as a reference. The new application
follows the structure of checkpad and uses PostgreSQL as its persistent data
source.

## Goals / Non-Goals

- Create, list, and delete recipes by ID, including recipes with duplicate names.
- Synchronize changes between clients through ElectricSQL and TanStack DB.
- Provide PostgreSQL locally through a Compose override; use an external
  PostgreSQL server in deployment.
- No authentication, data migration, recipe editing, or additional recipe fields.

## Decisions

- TanStack Start provides the UI and server-side APIs; Chakra UI v3 implements
  the UI.
- Drizzle manages the schema and migrations. ElectricSQL synchronizes
  PostgreSQL data into a TanStack collection through a server-side proxy;
  writes go through the application and return the transaction ID for
  synchronization.
- The production Compose file contains no PostgreSQL instance; the local
  override adds a persistent PostgreSQL instance with logical replication.
- Access must be protected outside the application while authentication is
  unavailable.

## Risks / Trade-offs

- ElectricSQL requires logical replication and appropriate permissions on the
  external PostgreSQL server.
- Database and synchronization errors must remain visible; optimistic changes
  must not be falsely presented as persistently saved.
- Unauthenticated writes are unsuitable for a public application.
