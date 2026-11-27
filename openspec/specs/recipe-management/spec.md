# recipe-management Specification

## Purpose

Persistently manage recipes with unique identities and synchronize their
changes between users.

## Requirements

### Requirement: View recipes

The system SHALL display only a signed-in user's saved recipes with their names
and synchronize changes from that user's other clients. Recipe synchronization
SHALL follow the current authenticated session across account changes.

#### Scenario: Saved recipes

- **WHEN** a signed-in user opens the application
- **THEN** their saved recipes are displayed and changes from their other clients are synchronized

#### Scenario: Another user's recipes

- **WHEN** a signed-in user loads their recipe list
- **THEN** recipes owned by other users are neither displayed nor synchronized

#### Scenario: Switch accounts in the same tab

- **WHEN** a user signs out and another user signs in in the same tab
- **THEN** the new user's recipes synchronize without waiting for the previous synchronization state to expire
- **AND** the previous user's recipes are not displayed or synchronized

#### Scenario: Session changes in another tab

- **WHEN** a sign-out or account change in another tab is detected
- **THEN** the tab stops displaying and synchronizing recipes for the previous session
- **AND** it synchronizes only the current authenticated user's recipes

#### Scenario: Delayed response from a previous session

- **WHEN** a recipe response or synchronization event from a previous session arrives after a session change
- **THEN** it cannot populate or modify the current user's recipe list

#### Scenario: Cached authenticated recipe response

- **WHEN** an authenticated recipe synchronization response is received
- **THEN** caches MUST NOT store it for reuse by a later session

### Requirement: Create recipes

The system SHALL persist recipes with a unique ID, a non-empty name, and the
signed-in user as owner. Duplicate names MUST be allowed.

#### Scenario: Duplicate names

- **WHEN** a user creates two recipes with the same valid name
- **THEN** two independently identifiable recipes are stored

#### Scenario: Empty name

- **WHEN** an empty or whitespace-only name is entered
- **THEN** no recipe is stored and an error is displayed

#### Scenario: Set the owner

- **WHEN** a signed-in user creates a recipe
- **THEN** the recipe is associated with that user's account

### Requirement: Delete recipes

The system SHALL delete a recipe by ID when it belongs to the signed-in user,
without affecting other recipes with the same name.

#### Scenario: Delete one recipe

- **WHEN** a user deletes one of their recipes
- **THEN** only the selected recipe is permanently removed from their list

#### Scenario: Delete another user's recipe

- **WHEN** a user attempts to delete a recipe owned by another user
- **THEN** the recipe remains unchanged and is not disclosed to the requesting user

### Requirement: Display errors

The system SHALL visibly report errors when loading, creating, and deleting recipes.
Synchronization errors SHALL be scoped to the current session and SHALL NOT
remain visible after synchronization has recovered.

#### Scenario: Saving fails

- **WHEN** a recipe cannot be saved
- **THEN** the error is displayed and no persistent success is falsely reported

#### Scenario: Change sessions after a synchronization error

- **WHEN** a new session starts after a previous session experienced a synchronization error
- **THEN** the previous session's error is not displayed as an error of the new session

#### Scenario: Synchronization recovers

- **WHEN** recipe synchronization recovers from an error in the current session
- **THEN** its synchronization error is cleared

#### Scenario: Recoverable synchronization conflict

- **WHEN** the synchronization service requires a normal refetch of a recipe stream
- **THEN** the system retries synchronization without presenting that conflict as a permanent failure

### Requirement: Delete recipes when an account is deleted

The system SHALL permanently delete all of a user's recipes when their account
is deleted.

#### Scenario: Delete associated recipes

- **WHEN** a user deletes their account
- **THEN** all recipes owned by that user are permanently deleted
- **AND** those recipes can no longer be accessed through the application
