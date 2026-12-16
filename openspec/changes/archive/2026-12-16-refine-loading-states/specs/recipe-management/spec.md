# Spec Delta

## ADDED Requirements

### Requirement: Show placeholder tiles while the overview loads

While the overview waits for the first synchronization of the session's
recipes, it SHALL keep its toolbar visible and show placeholder tiles shaped
like recipe tiles instead of a plain loading text. Creating a recipe SHALL
remain unavailable until the recipes have loaded.

#### Scenario: First synchronization of a session

- **WHEN** the overview is shown before the session's recipes have been synchronized
- **THEN** the toolbar is visible and several placeholder tiles are shown in the recipe grid
- **AND** assistive technologies can identify a status describing that recipes are loading
- **AND** neither empty state is shown

#### Scenario: Recipes arrive

- **WHEN** the first synchronization completes
- **THEN** the placeholder tiles are replaced by the recipe tiles or the appropriate empty state

#### Scenario: Synchronization fails before recipes are available

- **WHEN** synchronization fails before any recipe has been synchronized
- **THEN** the placeholder tiles are replaced by the synchronization error
