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
account from the settings page after explicit confirmation in an alert dialog
and entry of the account email address.

#### Scenario: Permanently delete an account

- **WHEN** a signed-in user confirms account deletion in the dialog using their account email address
- **THEN** their user account, authentication links, and sessions are permanently deleted
- **AND** their recipes and avatar are permanently deleted
- **AND** a notification email is sent after deletion

#### Scenario: Request account deletion from settings

- **WHEN** a signed-in user opens the account deletion dialog
- **THEN** their account remains intact until they enter the matching email address and confirm deletion

#### Scenario: Deletion notification cannot be sent

- **WHEN** account deletion succeeds but the notification email cannot be sent
- **THEN** the user is informed that the account was deleted and the email could not be sent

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

### Requirement: Change an existing password

The settings page SHALL allow a signed-in user with an existing Cookbook
password to change it by providing the current password, a valid new
password, and a matching confirmation. The existing registration password rules
SHALL apply and be displayed below the confirmation field, together with a live
matching status. Empty passwords SHALL NOT count as matching. Other sessions
SHALL remain signed in.

#### Scenario: Change an existing password

- **WHEN** a signed-in user supplies their correct current password and a valid new password
- **THEN** the new password replaces the previous password
- **AND** the current and other existing sessions remain signed in

#### Scenario: Incorrect current password

- **WHEN** the current password is incorrect
- **THEN** the password remains unchanged and an error is displayed

#### Scenario: New password violates the policy

- **WHEN** the new password does not meet the existing password requirements
- **THEN** the password remains unchanged and the user is informed of the requirements

#### Scenario: New passwords do not match

- **WHEN** the new password and its confirmation differ
- **THEN** the password remains unchanged and an error is displayed

#### Scenario: No Cookbook password exists

- **WHEN** the signed-in user has no Cookbook password
- **THEN** the settings page does not display a password change section
- **AND** the change-password operation does not create a password

#### Scenario: Password change fails

- **WHEN** a password change cannot be completed
- **THEN** the user is shown an error rather than a success message
