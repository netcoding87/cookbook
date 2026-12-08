## MODIFIED Requirements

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
