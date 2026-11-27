## ADDED Requirements

### Requirement: Local operation

The system SHALL provide PostgreSQL locally through a Compose override and
preserve recipe data across container restarts.

#### Scenario: Start the local database

- **WHEN** the local Compose configuration is started
- **THEN** PostgreSQL is available with logical replication enabled

### Requirement: External PostgreSQL server

The production Compose configuration MUST run without a local PostgreSQL
instance and use a configured external server.

#### Scenario: Configure deployment

- **WHEN** only the production Compose file is used
- **THEN** the application and ElectricSQL connect to the external PostgreSQL server

### Requirement: Protection without authentication

The initial version SHALL be documented as unauthenticated and MUST be
protected by external access control before public deployment.

#### Scenario: Read deployment documentation

- **WHEN** an operator prepares a deployment
- **THEN** they are informed that authentication is missing and external access control is required
