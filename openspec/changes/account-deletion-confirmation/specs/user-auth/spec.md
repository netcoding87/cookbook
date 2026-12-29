# Spec Delta

## MODIFIED Requirements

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
