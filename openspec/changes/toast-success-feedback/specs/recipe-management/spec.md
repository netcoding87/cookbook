# Spec Delta

## MODIFIED Requirements

### Requirement: Navigate recipe forms

The system SHALL provide creation access from the recipe list and editing
access from the recipe reading view. After a successful creation it SHALL
return to the list and show a success toast; after saving or cancelling an
edit it SHALL return to that recipe's reading view. It SHALL confirm before
discarding unsaved changes during in-app navigation and SHALL NOT request a
browser unload confirmation. Creation SHALL use `/new`, and editing SHALL use
`/:id/edit`.

#### Scenario: Edit from the existing list

- **WHEN** a user opens a recipe from the existing list and chooses to edit it from its reading view
- **THEN** the corresponding recipe editor opens
- **AND** the browser URL is `/:id/edit`

#### Scenario: Create from a dedicated route

- **WHEN** a signed-in user opens `/new`
- **THEN** the application displays the recipe creation form

#### Scenario: Successful save

- **WHEN** a user successfully creates a recipe
- **THEN** the application returns to the existing list and shows a success toast

#### Scenario: Return after editing

- **WHEN** a user successfully saves an edit or cancels editing
- **THEN** the application returns to that recipe's reading view
- **AND** a successful save is acknowledged with a success toast
- **AND** cancelling shows no confirmation

#### Scenario: Leave with unsaved changes

- **WHEN** a user attempts to leave a changed form using in-app navigation
- **THEN** the application asks for confirmation before discarding the changes
- **AND** cancelling the confirmation retains the form data

#### Scenario: Reload or close a changed form

- **WHEN** a user reloads the page or closes the tab with unsaved changes
- **THEN** the application does not request a browser unload confirmation
- **AND** the unsaved changes may be lost
