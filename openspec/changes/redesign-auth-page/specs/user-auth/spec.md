# Spec Delta

## ADDED Requirements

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
