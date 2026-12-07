## MODIFIED Requirements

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

## ADDED Requirements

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
