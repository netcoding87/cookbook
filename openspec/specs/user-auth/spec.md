# user-auth Specification

## Purpose

Provides reliable sign-in for users and protects their sessions and associated
account data from unauthorized access.

## Requirements

### Requirement: Email registration and sign-in

The system SHALL support registration and sign-in with an email address and
password. Newly registered email accounts MUST verify their email address
before accessing protected application data.

#### Scenario: Verified email account

- **WHEN** a user verifies their registration email
- **THEN** they can sign in with their email address and password

#### Scenario: Unverified email account

- **WHEN** a user with an unverified email address accesses protected application data
- **THEN** access is denied

### Requirement: Sign in with social providers

The system SHALL support sign-in and registration through Google, Microsoft,
and Apple.

#### Scenario: Successful social sign-in

- **WHEN** a user successfully completes sign-in with Google, Microsoft, or Apple
- **THEN** they receive a session for their user account

### Requirement: Safely link sign-in methods

The system SHALL automatically link a social account to an existing user
account when both have the same provider-verified email address.

#### Scenario: Same verified email address

- **WHEN** an authenticated provider returns the same verified email address as an existing account
- **THEN** the sign-in method is linked to that user account

#### Scenario: Provider email is not verified

- **WHEN** the email address returned by the provider is not marked as verified
- **THEN** the social account is not automatically linked to an existing account

### Requirement: End a user session

The system SHALL allow a signed-in user to end their session.

#### Scenario: Successful sign-out

- **WHEN** a user signs out
- **THEN** their current session is invalidated and they can no longer access protected application data

### Requirement: Delete one's own account

The system SHALL allow a signed-in user to permanently delete their own
account after explicit confirmation.

#### Scenario: Permanently delete an account

- **WHEN** a user confirms account deletion
- **THEN** their user account, authentication links, and sessions are permanently deleted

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

- **WHEN** a user signs in, registers, uses a social provider, or requests a verification email
- **THEN** the existing authentication and verification flows remain available

### Requirement: Replaceable authentication image

The authentication image SHALL be a local asset that an operator can replace
without changing application code.

#### Scenario: Replace the image

- **WHEN** an operator replaces the documented local image asset and deploys the application
- **THEN** the authentication experience displays the replacement image
