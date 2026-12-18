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

### Requirement: Read a recipe

The system SHALL provide a signed-in reading view for an owned recipe, accessible
from its entire dashboard tile. The view SHALL show all saved recipe details
and provide actions to edit, print, and delete the recipe, grouped in one split
menu button with editing as its primary action.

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
- **AND** the back action appears at the top left, with the recipe action split menu button at the top right
- **WHEN** a recipe is shown on a narrow screen
- **THEN** the back action and the recipe action split menu button appear together below the sharing controls, stacked vertically
- **AND** a horizontal line with additional space on either side appears above the back action, so the sharing controls are framed by a horizontal line above and below
- **AND** no horizontal line separates the back action from the split menu button
- **AND** its image appears near the top of the recipe details
- **AND** edit is visually distinguished as the primary action

#### Scenario: Group recipe actions in a split menu button

- **WHEN** a user reads a recipe on any screen width
- **THEN** a split menu button shows "Bearbeiten" as its primary part, which opens the recipe editor
- **AND** an attached menu trigger with an accessible label opens a menu containing "Drucken / PDF" and "Löschen"
- **AND** no separate print, edit, or delete buttons are shown
- **WHEN** the user selects "Drucken / PDF" in the menu
- **THEN** the browser print dialog opens
- **WHEN** the user selects "Löschen" in the menu
- **THEN** the deletion confirmation dialog opens with the cancel action focused

#### Scenario: Recipe actions during a synchronization failure

- **WHEN** a user reads a recipe while synchronization is failing
- **THEN** the "Bearbeiten" part of the split menu button and the "Löschen" menu item are unavailable
- **AND** the menu trigger remains available and "Drucken / PDF" can still be selected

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
- **AND** a success toast confirms that the recipe was deleted

#### Scenario: Deletion from the reading view fails

- **WHEN** the user confirms deletion from the reading view and deletion fails
- **THEN** the confirmation dialog stays open and shows the error above its actions
- **AND** the recipe remains displayed and no success is reported
- **AND** confirming again retries the deletion and cancelling closes the dialog without deleting
