# application-deployment Specification

## Purpose

Run the application locally and with an external PostgreSQL instance, and
ensure the required access protection for the unauthenticated version.

## Requirements

### Requirement: Local operation

The system SHALL provide PostgreSQL locally through a Compose override and
preserve recipe data across container restarts. Compose SHALL NOT define an
application service; the app SHALL run locally on the host through the Vite
development server.

#### Scenario: Start the local database

- **WHEN** the local Compose configuration is started
- **THEN** PostgreSQL is available with logical replication enabled

#### Scenario: Start local development

- **WHEN** the local Compose configuration is started
- **THEN** PostgreSQL and ElectricSQL are running, but no app container is running
- **AND** the app is started with the local Vite development server

### Requirement: External PostgreSQL server

The production Compose configuration MUST run without a local PostgreSQL
instance and use a configured external server.

#### Scenario: Configure deployment

- **WHEN** the production Compose services and the separate application are configured
- **THEN** the application and ElectricSQL connect to the external PostgreSQL server

### Requirement: Provide protected application access

The production deployment SHALL expose private recipe functionality only
through the authenticated application, protect ElectricSQL from direct public
access, and allow read-only access to explicitly shared recipes through their
enabled share links.

#### Scenario: Unauthenticated access

- **WHEN** an unauthenticated user calls a private recipe API or recipe synchronization
- **THEN** they receive no recipe data and cannot change recipes

#### Scenario: Public shared recipe access

- **WHEN** an unauthenticated user opens an enabled share link
- **THEN** they can read only the recipe shared by that link
- **AND** they cannot change recipes or access recipe synchronization

#### Scenario: Configure authentication

- **WHEN** an operator configures the application for production
- **THEN** they provide the required authentication secret and email delivery as secure runtime configuration
- **AND** they do not store secrets in the repository

#### Scenario: Deploy without social provider credentials

- **WHEN** the production application is deployed without Google, Microsoft, or Apple credentials
- **THEN** the application does not require those credentials to start or provide email/password authentication

### Requirement: Publish the application image

The system SHALL build and publish a Linux amd64 application image to Docker
Hub when changes are pushed to `master` and all automated checks and test
levels passed for that commit. Registry credentials MUST be provided as
GitHub Actions secrets.

#### Scenario: Publish a successful build

- **WHEN** a push to `master` is processed, all checks and test levels pass, and the build succeeds
- **THEN** the application image is published with the `latest` tag

#### Scenario: Tests fail before publication

- **WHEN** a push to `master` is processed and any check or test level fails
- **THEN** the workflow reports failure and does not publish a new image

#### Scenario: Build or registry authentication fails

- **WHEN** the build or registry authentication fails
- **THEN** the workflow reports failure and does not publish a new image

### Requirement: Deploy the published image

Dokploy SHALL run the published application image separately from Compose.
The Docker Hub webhook and Dokploy deployment configuration SHALL be managed
outside the repository.

#### Scenario: Redeploy after publication

- **WHEN** the operator has configured a Docker Hub webhook and Dokploy to pull and redeploy the published image
- **AND** Docker Hub delivers the webhook after a successful publication
- **THEN** Dokploy can pull and run the new application image

#### Scenario: Connect the separately deployed application

- **WHEN** the application is deployed separately from ElectricSQL
- **THEN** the application can reach ElectricSQL over a private network
- **AND** ElectricSQL is not exposed publicly

### Requirement: Configure optional photo recognition

The application SHALL treat photo recognition as optional runtime
configuration of an OpenAI-compatible endpoint and model, an API key where
the service requires one, and a daily photo import limit. The application SHALL start and provide all other
functionality without it. Credentials MUST be provided as secure runtime
configuration and MUST NOT be stored in the repository.

#### Scenario: Deploy without photo recognition

- **WHEN** the application is deployed without photo recognition configuration
- **THEN** the application starts and all other functionality, including the link import, works
- **AND** the photo import is not offered

#### Scenario: Configure a recognition service

- **WHEN** an operator configures endpoint and model of an OpenAI-compatible service with image input, and its API key where required
- **THEN** signed-in users are offered the photo import
- **AND** the API key is read from runtime configuration and is not exposed to browsers or logs

#### Scenario: Incomplete configuration

- **WHEN** the endpoint or the model is missing
- **THEN** the photo import is not offered and the application still starts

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
