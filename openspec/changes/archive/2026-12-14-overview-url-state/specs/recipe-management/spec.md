## MODIFIED Requirements

### Requirement: View synchronized recipes in tiles

The system SHALL display only a signed-in user's saved recipes with their
names, categories, ratings, difficulty, and optional images, and synchronize
changes from that user's other clients. Recipe synchronization SHALL follow
the current authenticated session across account changes. Users SHALL be able
to browse recipes in a tile view and filter them by category, difficulty,
minimum rating, and tags, and sort them by title, rating, category, or
difficulty.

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
- **AND** applied filters and the selected sort order are retained as described in "Keep overview selections in the URL"

#### Scenario: Sort recipes

- **WHEN** a signed-in user opens the recipe list
- **THEN** recipes are sorted by title in ascending order by default
- **AND** the user can sort by title, rating, category, or difficulty in ascending or descending order
- **AND** recipes without a rating appear after rated recipes in either rating order
- **AND** sorting is selected using a radio menu with a dropdown indicator
- **AND** the sort control appears before the filter controls

#### Scenario: Sort recipes by category

- **WHEN** a user sorts recipes by category
- **THEN** categories are ordered alphabetically by their displayed names
- **AND** the user can choose ascending or descending order
- **AND** recipes with the same category are ordered by title ascending

#### Scenario: Sort recipes by difficulty

- **WHEN** a user sorts recipes by difficulty
- **THEN** difficulties are ordered Easy, Medium, Hard in ascending order
- **AND** the user can choose descending order, which orders difficulties Hard, Medium, Easy
- **AND** recipes with the same difficulty are ordered by title ascending

#### Scenario: Sort recipes without category or difficulty

- **WHEN** recipes are sorted by category or difficulty
- **THEN** recipes without the selected sort value appear after recipes that have a value in both sort directions

#### Scenario: Expand recipe filters

- **WHEN** a signed-in user opens the recipe list
- **THEN** the filter drawer is closed by default
- **AND** the filter control shows the number of applied selections only when at least one filter is active
- **WHEN** the user opens the filter drawer
- **THEN** it opens from the right and fills the screen on narrow displays
- **AND** category, difficulty, rating, and tag groups are displayed vertically with separators
- **AND** filter headings have consistent styling and the minimum rating group is labeled "Bewertung"
- **AND** filter checkboxes and radio controls use the outline variant
- **AND** cancel and apply actions remain visible at the bottom while the filter content scrolls

#### Scenario: Apply filter changes

- **WHEN** a user changes filter selections in the drawer
- **THEN** the displayed recipes and applied filter count remain unchanged
- **WHEN** the user selects "Filter anwenden"
- **THEN** all selections take effect together and the drawer closes
- **AND** reopening the drawer shows the applied selections

#### Scenario: Discard filter changes

- **WHEN** a user dismisses the drawer using "Abbrechen", the close button, Escape, or the backdrop
- **THEN** unconfirmed changes are discarded and the applied filters remain unchanged
- **AND** reopening the drawer shows the applied selections

#### Scenario: Reset filter selections in the drawer

- **WHEN** a user resets filters in the drawer
- **THEN** all drawer selections are cleared without changing the applied filters
- **AND** the cleared selections take effect only when the user applies them
- **AND** the reset action is shown only when the drawer has selections

#### Scenario: Expand long filter groups

- **WHEN** the category or tag group contains more than five options
- **THEN** the collapsed group shows its first five options and any additional selected options
- **AND** the user can reveal all options using "Weitere anzeigen" and collapse them using "Weniger anzeigen"
- **AND** selected options remain visible when the group is collapsed
- **WHEN** the group contains five or fewer options
- **THEN** all options are shown without an expand action
- **AND** difficulty and rating options are always shown in full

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

- **WHEN** a user applies one or more category, difficulty, minimum-rating, or tag filters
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

## ADDED Requirements

### Requirement: Keep overview selections in the URL

The recipe overview SHALL represent its applied category, difficulty,
minimum-rating, and tag filters and its selected sort order in the URL, and
SHALL restore them from the URL. Default selections SHALL be omitted from the
URL. Unconfirmed filter drawer changes SHALL NOT change the URL.

#### Scenario: Apply filters or sort

- **WHEN** a user applies filters or chooses a sort order
- **THEN** the overview URL reflects the applied filters and sort order
- **AND** a new browser history entry is created

#### Scenario: Default overview

- **WHEN** no filter is applied and recipes are sorted by title in ascending order
- **THEN** the overview URL contains no filter or sort parameters

#### Scenario: Open an overview link

- **WHEN** a signed-in user opens, reloads, bookmarks, or duplicates an overview URL with filter or sort parameters
- **THEN** the overview shows the recipes of the current user with those filters and that sort order applied
- **AND** the filter control shows the number of applied selections
- **AND** opening the filter drawer shows those selections

#### Scenario: Navigate through history

- **WHEN** a user moves back or forward in the browser history between overview entries
- **THEN** the overview shows the filters and sort order of that entry

#### Scenario: Edit filters without applying them

- **WHEN** a user changes or resets selections in the filter drawer without applying them
- **THEN** the URL remains unchanged

#### Scenario: Clear filters

- **WHEN** a user applies cleared filters or clears them from the no-match state
- **THEN** filter parameters are removed from the URL
- **AND** the selected sort order is kept

#### Scenario: Invalid parameters

- **WHEN** the overview URL contains an unknown parameter value, such as an unknown category, difficulty, rating, or sort order
- **THEN** that value is ignored and the overview loads without an error
- **AND** the value is removed from the URL without adding a browser history entry

#### Scenario: Tag that is not available

- **WHEN** the overview URL filters by a tag that none of the user's recipes has
- **THEN** the tag remains applied and selectable in the filter drawer
- **AND** the no-match state is shown when no recipe matches

#### Scenario: Return to the overview

- **WHEN** a user returns to the overview from a recipe or recipe form using "Zurück zu den Rezepten", by saving or cancelling a new recipe, or after deleting a recipe
- **THEN** the overview shows the filters and sort order last applied in the overview in the current tab and session
- **AND** it shows the default overview when no selections were applied in the current tab and session

#### Scenario: Another session in the same tab

- **WHEN** a different user signs in in the same tab
- **THEN** the overview selections of the previous session are not restored when returning to the overview
