# Spec Delta

## ADDED Requirements

### Requirement: Request password recovery

The sign-in experience SHALL let users request password recovery by email
without an authenticated session. For an existing account, the system SHALL
send a reset link to its account email address. Responses SHALL NOT disclose
whether an account exists.

#### Scenario: Request a reset link

- **WHEN** a user requests recovery for an existing account email address
- **THEN** a reset link is sent to that address
- **AND** the user is told to check their email if an account exists

#### Scenario: Unknown email address

- **WHEN** a user requests recovery for an email address without an account
- **THEN** the user receives the same account-neutral response
- **AND** no account is created

#### Scenario: Delivery failure

- **WHEN** sending a recovery email fails
- **THEN** the failure is recorded for operators without exposing the reset link
- **AND** the response does not reveal whether the account exists

### Requirement: Reset a forgotten password

The system SHALL allow a user with a valid recovery link to set a new password
using the existing password policy and matching confirmation. A link SHALL
expire one hour after issuance and SHALL be usable only once.

#### Scenario: Reset a password

- **WHEN** a user submits a valid new password and matching confirmation using an unexpired, unused link
- **THEN** the new password replaces the previous password
- **AND** the used link cannot be used again
- **AND** other previously issued reset links remain valid until used or expired

#### Scenario: Invalid or expired link

- **WHEN** a user opens or submits an invalid, expired, or used link
- **THEN** the password remains unchanged
- **AND** the user is offered a way to request a new link

#### Scenario: Password does not meet requirements

- **WHEN** a new password violates the existing password policy
- **THEN** the password remains unchanged
- **AND** the user is informed of the requirements

#### Scenario: Confirmation does not match

- **WHEN** the password and confirmation do not match or are empty
- **THEN** the password remains unchanged
- **AND** the user is informed that the passwords must match

#### Scenario: Reset fails

- **WHEN** a password reset cannot be completed
- **THEN** the user is shown an error rather than a success message

### Requirement: Revoke sessions after password recovery

The system SHALL invalidate all existing sessions after a successful password
reset and require the user to sign in again.

#### Scenario: Reset with existing sessions

- **WHEN** a password reset succeeds while the account has active sessions
- **THEN** all those sessions are invalidated
- **AND** the user must sign in with the new password

### Requirement: Preserve email verification during recovery

Resetting a password SHALL NOT mark an unverified email address as verified.
The existing email verification requirement SHALL remain in effect.

#### Scenario: Recover an unverified account

- **WHEN** a user resets the password of an unverified account
- **THEN** the email address remains unverified
- **AND** verification is still required before accessing protected data
