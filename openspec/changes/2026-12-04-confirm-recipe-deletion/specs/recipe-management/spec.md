# Spec Delta

## MODIFIED Requirements

### Requirement: Delete recipes

The system SHALL display a confirmation dialog that identifies a selected
recipe by name before permanently deleting it by ID, and SHALL NOT delete it
unless the signed-in user confirms.

#### Scenario: Delete one recipe

- **WHEN** a user confirms deletion of one of their recipes
- **THEN** only the selected recipe is permanently removed from their list
- **AND** other recipes with the same name remain unchanged

#### Scenario: Cancel recipe deletion

- **WHEN** a user cancels the confirmation dialog
- **THEN** the recipe remains unchanged and no deletion occurs

#### Scenario: Focus the safe action initially

- **WHEN** the deletion confirmation dialog opens
- **THEN** the cancel action is focused initially

#### Scenario: Delete another user's recipe

- **WHEN** a user attempts to delete a recipe owned by another user
- **THEN** the recipe remains unchanged and is not disclosed to the requesting user
