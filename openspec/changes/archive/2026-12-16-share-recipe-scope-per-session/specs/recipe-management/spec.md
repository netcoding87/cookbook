# Spec Delta

## ADDED Requirements

### Requirement: Keep synchronized recipes across navigation

Recipes synchronized in the current verified session SHALL remain available
in the tab while the user navigates between signed-in pages. Pages that show
recipes SHALL use them immediately, without restarting the initial
synchronization or showing a recipe loading state. A loading state SHALL only
appear before the first synchronization of the session has completed.

#### Scenario: Return to the overview

- **GIVEN** the recipe overview has finished its initial synchronization in the current session
- **WHEN** the user opens a recipe, a recipe form, the settings, or the about page and then returns to the overview
- **THEN** the synchronized recipes are shown immediately
- **AND** no recipe loading state is displayed
- **AND** the applied search, filters, and sort order are retained as described in "Keep overview selections in the URL"

#### Scenario: Open a recipe after the overview loaded

- **GIVEN** recipes have been synchronized in the current session
- **WHEN** the user opens one of these recipes in its reading view
- **THEN** the recipe is shown immediately without a loading state

#### Scenario: Edit a recipe after the overview loaded

- **GIVEN** recipes have been synchronized in the current session
- **WHEN** the user opens the edit form of one of these recipes
- **THEN** the form does not wait for a new initial synchronization
- **AND** it still bases the edit on the recipe's current saved revision as described in "Detect concurrent recipe edits"

#### Scenario: Open an unknown recipe after synchronization

- **GIVEN** recipes have been synchronized in the current session
- **WHEN** the user opens a recipe that is not among the synchronized recipes
- **THEN** the reading view reports that the recipe is unavailable instead of showing a loading state indefinitely

#### Scenario: Changes arrive while on another page

- **GIVEN** recipes have been synchronized in the current session
- **WHEN** a recipe is created, changed, or deleted in another client while the user is on another signed-in page
- **THEN** the change is reflected when the user returns to the overview, without a new initial synchronization

#### Scenario: Saved change is visible in the overview

- **WHEN** the user saves a recipe and returns to the overview
- **THEN** the saved state of the recipe is shown without a recipe loading state

#### Scenario: Synchronization failure persists across navigation

- **GIVEN** synchronization is failing for the current session after recipes were synchronized
- **WHEN** the user navigates between the overview and a recipe
- **THEN** each page shows the previously synchronized recipes with the stale warning
- **AND** recipe and sharing changes remain blocked until synchronization recovers

#### Scenario: First synchronization of a session

- **WHEN** a session has not completed its first recipe synchronization
- **THEN** the overview shows a loading state and does not present an empty state as a successful result

#### Scenario: Session ends or changes

- **WHEN** the user signs out, the account changes, or the session is replaced
- **THEN** the recipes kept for the previous session are discarded and no longer synchronized
- **AND** the next session starts with its own first synchronization
