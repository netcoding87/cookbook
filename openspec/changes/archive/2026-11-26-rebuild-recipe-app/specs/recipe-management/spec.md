## ADDED Requirements

### Requirement: View recipes

The system SHALL display saved recipes with their names and synchronize
changes from other clients.

#### Scenario: Saved recipes

- **WHEN** a user opens the application
- **THEN** their saved recipes are displayed

### Requirement: Create recipes

The system SHALL persist recipes with a unique ID and a non-empty name.
Duplicate names MUST be allowed.

#### Scenario: Duplicate names

- **WHEN** two recipes are created with the same valid name
- **THEN** two independently identifiable recipes are stored

#### Scenario: Empty name

- **WHEN** an empty or whitespace-only name is entered
- **THEN** no recipe is stored and an error is displayed

### Requirement: Delete recipes

The system SHALL delete a recipe by its ID without affecting other recipes
with the same name.

#### Scenario: Delete one recipe

- **WHEN** a user deletes a recipe
- **THEN** only the selected recipe is permanently removed from the list

### Requirement: Display errors

The system SHALL visibly report errors when loading, creating, and deleting recipes.

#### Scenario: Saving fails

- **WHEN** a recipe cannot be saved
- **THEN** the error is displayed and no persistent success is falsely reported
