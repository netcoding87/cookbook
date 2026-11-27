# Spec Delta

## REMOVED Requirements

### Requirement: Unauthenticated access model

The initial version SHALL be documented as unauthenticated and MUST be
protected by external access control before public deployment.

#### Scenario: Read deployment documentation

- **WHEN** an operator prepares a deployment
- **THEN** they are informed that authentication is missing and external access control is required

**Reason**: The application gains native authentication and protects recipe
access based on the user's session.

**Migration**: Configure production access with Better Auth, OAuth credentials,
and email delivery; keep ElectricSQL accessible only on the internal network.

## ADDED Requirements

### Requirement: Provide protected application access

The production deployment SHALL expose recipe functionality only through the
authenticated application and protect ElectricSQL from direct public access.

#### Scenario: Unauthenticated access

- **WHEN** an unauthenticated user calls a recipe API or recipe synchronization
- **THEN** they receive no recipe data and cannot change recipes

#### Scenario: Configure authentication

- **WHEN** an operator configures the application for production
- **THEN** they provide the required authentication and OAuth secrets and email delivery as secure runtime configuration
- **AND** they do not store secrets in the repository
