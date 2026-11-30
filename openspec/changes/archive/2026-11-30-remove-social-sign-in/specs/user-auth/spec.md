# Spec Delta

## MODIFIED Requirements

### Requirement: Email registration and sign-in

The system SHALL support registration and sign-in exclusively with an email
address and password. Newly registered email accounts MUST verify their email
address before accessing protected application data.

#### Scenario: Verified email account

- **WHEN** a user verifies their registration email
- **THEN** they can sign in with their email address and password

#### Scenario: Unverified email account

- **WHEN** a user with an unverified email address accesses protected application data
- **THEN** access is denied

#### Scenario: Social sign-in is unavailable

- **WHEN** a user opens the authentication page or directly requests a social sign-in, callback, or account-linking operation
- **THEN** no social sign-in option is offered
- **AND** no social authentication or account link is created

### Requirement: Responsive authentication presentation

The authentication experience SHALL show its forms on the left and a food
image on the right on sufficiently wide screens. On small screens it SHALL
hide the image and keep authentication controls accessible.

#### Scenario: Wide screen

- **WHEN** a user opens the authentication experience on a wide screen
- **THEN** the authentication content appears to the left of the image

#### Scenario: Small screen

- **WHEN** a user opens the authentication experience on a small screen
- **THEN** the image is hidden and the authentication controls remain usable

#### Scenario: Existing authentication flows

- **WHEN** a user signs in, registers, or requests a verification email
- **THEN** the existing email/password authentication and verification flows remain available

## REMOVED Requirements

### Requirement: Sign in with social providers

**Reason**: External identity providers are no longer supported.
**Migration**: Use email and password; there are no relevant existing social-only accounts to migrate.

### Requirement: Safely link sign-in methods

**Reason**: Social sign-in and account linking are no longer supported.
**Migration**: Use an email/password account; no social-account migration is planned.
