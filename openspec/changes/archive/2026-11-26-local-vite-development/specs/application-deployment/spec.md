## MODIFIED Requirements

### Requirement: Local operation

The system SHALL provide PostgreSQL locally through a Compose override and
preserve recipe data across container restarts. The default local Compose
configuration SHALL start only PostgreSQL and ElectricSQL; the app SHALL run
locally on the host through the Vite development server.

#### Scenario: Start the local database

- **WHEN** the local Compose configuration is started
- **THEN** PostgreSQL is available with logical replication enabled

#### Scenario: Start local development

- **WHEN** the local Compose configuration is started without an additional profile
- **THEN** PostgreSQL and ElectricSQL are running, but no app container is running
- **AND** the app is started with the local Vite development server
