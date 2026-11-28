# User Authentication

## ADDED Requirements

### Requirement: Change an existing password

The settings page SHALL allow a signed-in user with an existing Cookbook
password to change it by providing the current password and a valid new
password. The existing registration password rules SHALL apply. Other
sessions SHALL remain signed in.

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

#### Scenario: No Cookbook password exists

- **WHEN** the signed-in user has no Cookbook password
- **THEN** the settings page does not display a password change section
- **AND** the change-password operation does not create a password

#### Scenario: Password change fails

- **WHEN** a password change cannot be completed
- **THEN** the user is shown an error rather than a success message

## MODIFIED Requirements

### Requirement: Delete one's own account

The system SHALL allow a signed-in user to permanently delete their own
account from the settings page after explicit confirmation.

#### Scenario: Permanently delete an account

- **WHEN** a user confirms account deletion
- **THEN** their user account, authentication links, and sessions are permanently deleted

#### Scenario: Request account deletion from settings

- **WHEN** a signed-in user requests account deletion from settings
- **THEN** they receive the existing email confirmation link
- **AND** their account and recipes remain until the link is confirmed
