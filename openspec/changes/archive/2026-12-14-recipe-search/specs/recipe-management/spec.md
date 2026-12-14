## ADDED Requirements

### Requirement: Search recipes in the overview

The recipe overview SHALL provide a search field that narrows the displayed
recipes to those matching every entered word. A word SHALL match when it occurs
in a recipe's title, subtitle, tags, or ingredient names, ignoring letter case
and diacritics. The search SHALL combine with the applied filters and sort
order and SHALL be kept in the overview URL.

#### Scenario: Search field placement

- **WHEN** a signed-in user views the overview controls
- **THEN** a search field labeled "Rezepte durchsuchen" is shown in the overview toolbar together with the sort and filter controls
- **AND** on narrow displays the search field shares its row with the "Rezept anlegen" action, above the sort and filter controls

#### Scenario: Search while typing

- **WHEN** a user enters text into the search field
- **THEN** the displayed recipes are narrowed without a separate confirmation step

#### Scenario: Several words

- **WHEN** a user searches for several words separated by whitespace
- **THEN** only recipes in which every word occurs are displayed
- **AND** the words may occur in different fields of the recipe and in any order

#### Scenario: Searched fields

- **WHEN** a word occurs in a recipe's title, subtitle, a tag, or an ingredient name as a part of a word
- **THEN** the recipe matches that word
- **WHEN** a word occurs only in the recipe's preparation, source, ingredient amounts, or units
- **THEN** the recipe does not match that word

#### Scenario: Case and diacritics

- **WHEN** a user searches for "kase" or "KÄSE"
- **THEN** recipes containing "Käse" in a searched field match

#### Scenario: Blank search

- **WHEN** the search field is empty or contains only whitespace
- **THEN** no search restriction is applied
- **AND** the overview URL contains no search parameter

#### Scenario: Clear the search

- **WHEN** a search term is entered
- **THEN** a clear action is shown in the search field
- **WHEN** the user clears the search
- **THEN** the search restriction is removed and the applied filters and sort order are kept

#### Scenario: Combine search with filters and sorting

- **WHEN** a search term and filters are applied
- **THEN** only recipes matching both the search and every active filter group are displayed in the selected sort order
- **AND** the filter control's count of applied selections does not include the search

#### Scenario: Search in the URL

- **WHEN** a user enters or changes a search term
- **THEN** the overview URL contains the trimmed search term
- **AND** typing replaces the current browser history entry instead of adding one per change
- **WHEN** a signed-in user opens, reloads, or duplicates an overview URL with a search term
- **THEN** the search field shows that term and the recipes are narrowed accordingly
- **AND** returning to the overview as described in "Keep overview selections in the URL" restores the search term

#### Scenario: Search during synchronization failures

- **WHEN** synchronization fails and previously synchronized recipes are shown with a stale warning
- **THEN** the user can still search those recipes

#### Scenario: Long search terms

- **WHEN** a search term from the URL or input exceeds 100 characters
- **THEN** only its first 100 characters are used
- **AND** the overview loads without an error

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
- **THEN** on wide displays the "Rezept anlegen" action appears to the right of the filter controls
- **AND** on narrow displays it appears to the right of the search field, above the sort and filter controls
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

### Requirement: Guide users through empty recipe lists

The recipe overview SHALL present distinct illustrated states for an empty
collection and for filters or searches with no matches. Each state SHALL include a prominent
terracotta-accented illustration, a heading, descriptive text, and a contextual
action.

#### Scenario: No saved recipes

- **WHEN** the user's recipes have loaded successfully and the collection is empty
- **THEN** the overview explains that no recipes have been saved
- **AND** its action opens the recipe creation form

#### Scenario: No recipes match the filters

- **WHEN** the user's recipes have loaded successfully, at least one recipe exists, and no recipes match the selected filters and search
- **THEN** the overview explains that no recipes match the search or filters
- **AND** its action clears the search and all category, difficulty, rating, and tag filters
- **AND** the recipe list reflects the cleared search and filters

#### Scenario: Loading or synchronization failure

- **WHEN** recipes are loading or a loading or synchronization error occurs
- **THEN** the overview does not present either empty state as a successful result
