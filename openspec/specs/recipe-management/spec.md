# recipe-management Specification

## Purpose

Rezepte mit eindeutiger Identität dauerhaft verwalten und ihre Änderungen
zwischen Benutzern synchronisieren.

## Requirements

### Requirement: View recipes

The system SHALL display only a signed-in user's saved recipes with their names
and synchronize changes from that user's other clients.

#### Scenario: Saved recipes

- **WHEN** a signed-in user opens the application
- **THEN** their saved recipes are displayed and changes from their other clients are synchronized

#### Scenario: Another user's recipes

- **WHEN** a signed-in user loads their recipe list
- **THEN** recipes owned by other users are neither displayed nor synchronized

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

### Requirement: Fehler anzeigen

Das System SHALL Fehler beim Laden, Anlegen und Löschen sichtbar melden.

#### Scenario: Speichern schlägt fehl

- **WHEN** ein Rezept nicht gespeichert werden kann
- **THEN** wird der Fehler angezeigt und kein dauerhafter Erfolg vorgetäuscht

### Requirement: Delete recipes when an account is deleted

The system SHALL permanently delete all of a user's recipes when their account
is deleted.

#### Scenario: Delete associated recipes

- **WHEN** a user deletes their account
- **THEN** all recipes owned by that user are permanently deleted
- **AND** those recipes can no longer be accessed through the application
