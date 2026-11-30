# Spec Delta

## MODIFIED Requirements

### Requirement: Provide protected application access

The production deployment SHALL expose recipe functionality only through the
authenticated application and protect ElectricSQL from direct public access.

#### Scenario: Unauthenticated access

- **WHEN** an unauthenticated user calls a recipe API or recipe synchronization
- **THEN** they receive no recipe data and cannot change recipes

#### Scenario: Configure authentication

- **WHEN** an operator configures the application for production
- **THEN** they provide the required authentication secret and email delivery as secure runtime configuration
- **AND** they do not store secrets in the repository

#### Scenario: Deploy without social provider credentials

- **WHEN** the production Compose configuration is deployed without Google, Microsoft, or Apple credentials
- **THEN** the application does not require those credentials to start or provide email/password authentication
