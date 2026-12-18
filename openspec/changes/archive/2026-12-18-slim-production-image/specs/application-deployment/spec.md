# Spec Delta

## ADDED Requirements

### Requirement: Apply migrations at application start

The production application SHALL apply all pending database migrations when it
starts and SHALL NOT answer requests before they are applied. When a
migration fails, the application SHALL report the failure in its log and
terminate instead of serving requests. Concurrent starts SHALL NOT apply the
same migration twice.

#### Scenario: Start with pending migrations

- **WHEN** the production application starts against a database with pending migrations
- **THEN** it applies them before it answers the first request

#### Scenario: Start with an up-to-date database

- **WHEN** the production application starts against a fully migrated database
- **THEN** it applies no migration and serves requests

#### Scenario: Migration fails

- **WHEN** a pending migration fails during startup
- **THEN** the failure is logged without credentials
- **AND** the process terminates without serving requests

#### Scenario: Two instances start at once

- **WHEN** two application instances start against the same database with pending migrations
- **THEN** each migration is applied exactly once and both instances serve requests afterwards

#### Scenario: Local development server

- **WHEN** a developer starts the Vite development server
- **THEN** no migration is applied automatically
- **AND** migrations are applied with the documented migration command

### Requirement: Minimal application image

The published application image SHALL contain only the Node runtime, the
built server output with its traced runtime dependencies, and the database
migrations. It SHALL NOT contain development dependencies, the full project
dependency tree or application source files.

#### Scenario: Inspect the published image

- **WHEN** the contents of the published application image are listed
- **THEN** they include the built server output and the migrations
- **AND** they include no project-level `node_modules` directory and no source files

#### Scenario: Run the published image

- **WHEN** the published image is started with the documented runtime configuration
- **THEN** it applies pending migrations and serves the application, including image processing
