# test-automation Specification

## Purpose

Verify the application automatically on three test levels, in a disposable
environment that runs the same way locally and in continuous integration, so
defects are found before changes reach `master` or production.

## Requirements

### Requirement: Separate unit and component tests

The project SHALL provide a unit level that runs without network access,
database, or browser and covers green paths, validation, and error cases of
server and client code separately. Network requests of client code under test
SHALL be answered by request-level mocks, not by replacing application modules.

#### Scenario: Run the unit level without services

- **WHEN** a developer runs the unit level on a machine without Docker, database, or network access
- **THEN** all unit and component tests run and pass

#### Scenario: Cover a client error case

- **WHEN** a client component under test receives a failing response for a request it sends
- **THEN** the test observes the error presentation the user would see
- **AND** the failing response is defined as a mocked HTTP response, not as a mocked application module

#### Scenario: Unhandled request in a unit test

- **WHEN** code under test sends a request that no mock defines
- **THEN** the test fails and names the unhandled request

### Requirement: Integration tests against a real database

The project SHALL provide an integration level that exercises server request
handlers against a real, freshly migrated PostgreSQL without a browser. It
SHALL cover authorization, ownership, revision conflicts, share access, and
session-scoped synchronization filters.

#### Scenario: Run integration tests by default

- **WHEN** the integration level is started
- **THEN** its tests run against a database created for this run and are not skipped for missing configuration

#### Scenario: Reject access across users

- **WHEN** an integration test requests another user's recipe through the server handlers
- **THEN** the test verifies that no recipe data is returned and nothing is changed

### Requirement: End-to-end journeys in a headless browser

The project SHALL provide an end-to-end level that runs core user journeys in
a headless browser against the production build with real database,
synchronization, and email delivery. It SHALL be limited to core journeys and
SHALL NOT repeat presentation details that lower levels cover.

#### Scenario: Core recipe journey

- **WHEN** the end-to-end level runs
- **THEN** a signed-in user creates, edits, and deletes a recipe through the user interface
- **AND** the changes appear through synchronization without a page reload

#### Scenario: Registration with email verification

- **WHEN** the end-to-end level runs
- **THEN** a new user registers, confirms the address with the link from the delivered email, and signs in

#### Scenario: Shared recipe journey

- **WHEN** a user enables a share link and an unauthenticated browser opens it
- **THEN** the unauthenticated browser reads the recipe without being able to change it
- **AND** after sharing is disabled, the link no longer shows the recipe

#### Scenario: Failure evidence

- **WHEN** an end-to-end journey fails
- **THEN** a trace and screenshot of the failing journey are kept for inspection

### Requirement: Disposable test environment

Integration and end-to-end levels SHALL start their own isolated services,
migrate the schema, and remove the services afterwards, with the same command
locally and in CI. They SHALL use generated throwaway credentials and SHALL
NOT read or modify local `.env` configuration or development data.

#### Scenario: Run locally with Docker

- **WHEN** a developer with Docker runs the integration or end-to-end level
- **THEN** the required services start automatically, the schema is migrated, and the tests run
- **AND** the services are removed after the run, also when tests fail

#### Scenario: Local development data stays untouched

- **WHEN** a test level runs while local development services and `.env` exist
- **THEN** the run uses its own services and configuration and leaves development data unchanged

#### Scenario: Optional features off by default

- **WHEN** a test level runs without explicitly enabling an optional feature such as photo recognition
- **THEN** that feature is disabled regardless of local configuration

### Requirement: Coverage reporting

The project SHALL report code coverage of the unit and integration levels
without enforcing a minimum threshold. The report SHALL be available from
every CI run.

#### Scenario: Coverage in CI

- **WHEN** a CI run completes the unit and integration levels
- **THEN** a coverage report is attached to the run
- **AND** the run does not fail because of the coverage amount

### Requirement: Checks on every pull request

Every pull request and every push to `master` SHALL run static checks
(types, lint, formatting, build), the unit level, the integration level,
and the end-to-end level as separately reported checks.

#### Scenario: Failing check on a pull request

- **WHEN** any test level or static check fails for a pull request
- **THEN** the pull request shows that check as failed with the name of its level

#### Scenario: Passing pull request

- **WHEN** all checks pass for a pull request
- **THEN** each level is reported as a separate successful check that branch protection can require
