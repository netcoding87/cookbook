# Spec Delta

## ADDED Requirements

### Requirement: View synchronized recipes in tiles

The system SHALL display only a signed-in user's saved recipes with their
names, categories, ratings, difficulty, and optional images, and synchronize
changes from that user's other clients. Recipe synchronization SHALL follow
the current authenticated session across account changes. Users SHALL be able
to browse recipes in a tile view and filter them by category, difficulty,
minimum rating, and tags, and sort them by title or rating.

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

#### Scenario: Recipe view

- **WHEN** a signed-in user opens the recipe list
- **THEN** recipes are displayed in a tile view
- **AND** no controls to switch layouts are displayed
- **AND** filters are not retained after leaving the list

#### Scenario: Sort recipes

- **WHEN** a signed-in user opens the recipe list
- **THEN** recipes are sorted by title in ascending order by default
- **AND** the user can sort by title or rating in ascending or descending order
- **AND** recipes without a rating appear after rated recipes in either rating order
- **AND** sorting is selected using a radio menu with a dropdown indicator
- **AND** the sort control appears before the filter controls

#### Scenario: Expand recipe filters

- **WHEN** a signed-in user opens the recipe list
- **THEN** the filter controls are collapsed by default
- **AND** the user can expand or collapse them
- **AND** the expanded filter panel has top and bottom borders without a contrasting background
- **AND** the filter control shows the number of active selections only when at least one filter is active
- **AND** the user can clear all active filters using a reset action shown only when filters are active
- **AND** filter headings have consistent styling and the minimum rating group is labeled "Bewertung"
- **AND** filter checkboxes and radio controls use the outline variant

#### Scenario: Create a recipe from the overview

- **WHEN** a signed-in user views the overview controls
- **THEN** the "Rezept anlegen" action appears to the right of the filter controls
- **AND** it opens the recipe creation form

#### Scenario: Recipe details

- **WHEN** a recipe is displayed in the tile view
- **THEN** its title, category, rating, and difficulty are shown
- **AND** its saved image is shown when available

#### Scenario: Recipe without an image

- **WHEN** a recipe without a saved image is displayed
- **THEN** a neutral image placeholder with an icon and no visible text is shown

#### Scenario: Filter recipes

- **WHEN** a user selects one or more category, difficulty, minimum-rating, or tag filters
- **THEN** only recipes matching every active filter group are displayed
- **AND** a recipe matches a category or difficulty group when it matches any selected value in that group
- **AND** a recipe matches multiple selected tags only when it has every selected tag
- **AND** the minimum rating is a single radio selection that matches recipes with that rating or a higher rating
- **AND** no rating is selected initially or after clearing all filters
- **AND** category, difficulty, and tag selections use checkboxes and support multiple values

#### Scenario: Filter by a parent category

- **WHEN** a user filters by a category that has child categories
- **THEN** recipes assigned to that category or any of its child categories are displayed

#### Scenario: Recipe list introduction

- **WHEN** a signed-in user opens the recipe list
- **THEN** the introductory text "Deine Rezepte an einem Ort." is not displayed

### Requirement: Present recipe tile metadata and actions

The system SHALL present recipe metadata and actions in tile view without
field labels, while keeping optional metadata absent when it has no value.

#### Scenario: Show recipe tile metadata

- **WHEN** a recipe with a rating, difficulty, and category is shown in tile view
- **THEN** its rating appears as stars at the bottom-right of its image, not as text
- **AND** its difficulty appears in a subtle badge beside its title
- **AND** easy, medium, and hard badges use green, yellow, and red respectively
- **AND** its title stays on one line and is truncated when it does not fit
- **AND** its category appears close below the title in smaller, lighter-weight text
- **AND** extra space separates the category from the tile actions
- **AND** no field labels are shown for the rating, difficulty, or category

#### Scenario: Omit unset tile metadata

- **WHEN** a recipe with no rating or difficulty is shown in tile view
- **THEN** no rating is shown on its image
- **AND** no difficulty badge is shown beside its title

#### Scenario: Show tile actions

- **WHEN** a recipe is shown in tile view
- **THEN** its edit and delete buttons appear below the tile content
- **AND** the buttons are side by side and each occupies half of the available width

## REMOVED Requirements

### Requirement: View recipes

**Reason**: Replaced by tile-only browsing and the relocated creation action.

**Migration**: Use the tile-only recipe overview, retaining synchronization,
filtering, and sorting behavior.

### Requirement: Present recipe tiles

**Reason**: Replaced by the tile presentation requirement without the obsolete
list-view scenario.

**Migration**: Existing tile metadata and actions remain unchanged.

### Requirement: Present recipe list metadata

**Reason**: The list layout is removed in favor of the tile layout.

**Migration**: Recipes remain available in the tile layout; no data migration is needed.
