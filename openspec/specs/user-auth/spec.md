# user-auth Specification

## Purpose

Provides reliable sign-in for users and protects their sessions and associated
account data from unauthorized access.

## Requirements

### Requirement: Email registration and sign-in

The system SHALL support registration and sign-in exclusively with an email
address and password. Registration SHALL NOT ask users for a separate name.
Newly registered email accounts MUST verify their email address before
accessing protected application data.

#### Scenario: Register without a name

- **WHEN** a user opens the registration form
- **THEN** the form does not ask for a name
- **AND** the user can register using an email address and password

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

### Requirement: Do not retain separate account names

The system SHALL use each account's email address as its internal
authentication name and SHALL NOT store a separate user-supplied name.

#### Scenario: Register with a supplied name

- **WHEN** a registration request includes a name different from its email address
- **THEN** the account's internal authentication name is the account email address

#### Scenario: Update an account name

- **WHEN** a client attempts to set a separate account name
- **THEN** no separate name is stored
- **AND** the account's internal authentication name remains its email address

#### Scenario: Existing accounts are upgraded

- **WHEN** an existing account is upgraded to this behavior
- **THEN** its previously stored name is replaced by its account email address
- **AND** its credentials, verification status, recipes, and avatar remain unchanged

### Requirement: Show registration verification instructions

After successful email registration, the system SHALL show a verification
notice until the user chooses to return to sign-in. The notice SHALL explain
that the user needs to activate their account using the email verification
link and SHALL offer a way to request another link.

#### Scenario: Successful registration

- **WHEN** a user successfully registers an email account
- **THEN** the verification notice explains that a verification email will be sent
- **AND** the notice instructs the user to check their inbox and spam folder and activate the account using the link
- **AND** the user can request another verification link

#### Scenario: Session refresh while viewing the notice

- **WHEN** the user's session is refreshed while the verification notice is displayed
- **THEN** the notice remains available after the refresh rather than returning to sign-in

#### Scenario: Return to sign-in

- **WHEN** the user chooses to return to sign-in from the verification notice
- **THEN** the sign-in form is displayed
- **AND** the user still cannot access protected application data until their email address is verified

#### Scenario: Registration fails

- **WHEN** registration fails
- **THEN** the user is shown an error instead of the verification notice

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

#### Scenario: Deletion confirmation in the application frame

- **WHEN** account deletion succeeds
- **THEN** the confirmation is shown inside the application frame with the brand and theme selection but without an account menu
- **AND** it shows a decorative illustration that assistive technology ignores, the heading "Konto gelöscht", and a single action that leads to sign-in on the start page

#### Scenario: Deletion confirmation matches the notification email

- **WHEN** account deletion succeeds
- **THEN** the text below the confirmation heading is the same farewell text as the body of the notification email

#### Scenario: Leave the deletion confirmation

- **WHEN** the user chooses "Zur Anmeldung" on the deletion confirmation
- **THEN** the address changes to the start page and the sign-in form is shown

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
