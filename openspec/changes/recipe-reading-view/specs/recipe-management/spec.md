## ADDED Requirements

### Requirement: Read a recipe

The system SHALL provide a signed-in reading view for an owned recipe, accessible
from its entire dashboard tile. The view SHALL show all saved recipe details
and provide actions to edit and delete the recipe.

#### Scenario: Open a recipe

- **WHEN** a signed-in user activates a recipe tile
- **THEN** the selected recipe opens in its reading view
- **AND** recipes with the same title remain independently accessible

#### Scenario: Show saved details

- **WHEN** a user reads a recipe
- **THEN** the view shows its title and any saved subtitle, category, tags, rating, difficulty, servings, preparation time, cooking time, rest time, ingredients in their saved order, formatted preparation, source, and image
- **AND** optional details without values are not presented as saved values

#### Scenario: Rating and difficulty

- **WHEN** a recipe has a rating or difficulty
- **THEN** its rating is shown as stars
- **AND** its difficulty is shown as a badge using the same colors as the dashboard
- **AND** the rating and difficulty appear above the image, on the left and right respectively, with space below them
- **AND** the rating and category have no visible field labels

#### Scenario: Recipe has no image

- **WHEN** a recipe has no saved image
- **THEN** the reading view shows an image placeholder
- **AND** any rating and difficulty still appear above it

#### Scenario: Category and tags

- **WHEN** a recipe has a category or tags
- **THEN** its category appears close to the title
- **AND** its tags appear just below the category as individual badges without a visible field label, wrapping as needed
- **AND** more space separates the tags from the time details
- **AND** tags remain visible when no category is saved

#### Scenario: Servings in the ingredients heading

- **WHEN** a recipe has servings
- **THEN** the ingredients heading shows the saved servings in parentheses with a lighter weight
- **AND** the heading remains visible even if no ingredients are saved

#### Scenario: Ingredients without servings

- **WHEN** a recipe has ingredients but no servings
- **THEN** the ingredients heading appears without parentheses

#### Scenario: Responsive reading layout

- **WHEN** a recipe is shown on a wide screen
- **THEN** its image appears at the top right of the recipe details
- **AND** preparation spans the full width below the two-column details
- **AND** the back action appears at the top left, with edit and delete at the top right
- **WHEN** a recipe is shown on a narrow screen
- **THEN** all actions appear together below the recipe, stacked vertically
- **AND** a horizontal line with additional space on either side separates the back action from the edit action
- **AND** its image appears near the top of the recipe details
- **AND** edit is visually distinguished as the primary action

#### Scenario: Return to the dashboard

- **WHEN** a user selects the back action in the reading view
- **THEN** the recipe list opens

#### Scenario: Unavailable or inaccessible recipe

- **WHEN** a recipe cannot be loaded or is not accessible to the current user
- **THEN** the reading view does not disclose another user's recipe
- **AND** the user sees an appropriate error and can return to the recipe list

#### Scenario: Delete from the reading view

- **WHEN** the user confirms deletion from the reading view and deletion succeeds
- **THEN** the user returns to the recipe list
- **AND** a deletion failure is reported without falsely claiming success

## MODIFIED Requirements

### Requirement: Present recipe tile metadata and actions

The system SHALL present recipe metadata in tile view without field labels,
while keeping optional metadata absent when it has no value. Each tile SHALL
open the recipe's reading view rather than offering edit or delete actions.

#### Scenario: Show recipe tile metadata

- **WHEN** a recipe with a rating, difficulty, and category is shown in tile view
- **THEN** its rating appears as stars at the bottom-right of its image, not as text
- **AND** its difficulty appears in a subtle badge beside its title
- **AND** easy, medium, and hard badges use green, yellow, and red respectively
- **AND** its title stays on one line and is truncated when it does not fit
- **AND** its category appears close below the title in smaller, lighter-weight text
- **AND** no field labels are shown for the rating, difficulty, or category

#### Scenario: Omit unset tile metadata

- **WHEN** a recipe with no rating or difficulty is shown in tile view
- **THEN** no rating is shown on its image
- **AND** no difficulty badge is shown beside its title

#### Scenario: Show tile actions

- **WHEN** a recipe is shown in tile view
- **THEN** the entire tile links to its reading view
- **AND** edit and delete buttons are not displayed on the dashboard

### Requirement: Navigate recipe forms

The system SHALL provide creation access from the recipe list and editing
access from the recipe reading view. After a successful creation it SHALL
return to the list and show success; after saving or cancelling an edit it
SHALL return to that recipe's reading view. It SHALL confirm before discarding
unsaved changes during in-app navigation and SHALL NOT request a browser unload
confirmation. Creation SHALL use `/new`, and editing SHALL use `/:id/edit`.

#### Scenario: Edit from the existing list

- **WHEN** a user opens a recipe from the existing list and chooses to edit it from its reading view
- **THEN** the corresponding recipe editor opens
- **AND** the browser URL is `/:id/edit`

#### Scenario: Create from a dedicated route

- **WHEN** a signed-in user opens `/new`
- **THEN** the application displays the recipe creation form

#### Scenario: Successful save

- **WHEN** a user successfully creates a recipe
- **THEN** the application returns to the existing list and shows success

#### Scenario: Return after editing

- **WHEN** a user successfully saves an edit or cancels editing
- **THEN** the application returns to that recipe's reading view
- **AND** a successful save is acknowledged

#### Scenario: Leave with unsaved changes

- **WHEN** a user attempts to leave a changed form using in-app navigation
- **THEN** the application asks for confirmation before discarding the changes
- **AND** cancelling the confirmation retains the form data

#### Scenario: Reload or close a changed form

- **WHEN** a user reloads the page or closes the tab with unsaved changes
- **THEN** the application does not request a browser unload confirmation
- **AND** the unsaved changes may be lost
