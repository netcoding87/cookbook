## ADDED Requirements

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
