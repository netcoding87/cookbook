# Spec Delta

## ADDED Requirements

### Requirement: Capture recipe details

The system SHALL allow a signed-in user to create and edit a recipe with a
title, subtitle, tags, category, rating, difficulty, servings, preparation
time, cooking time, rest time, ingredients, formatted preparation, source, and
one image. Only the title SHALL be required for a recipe without ingredients.

#### Scenario: Save a minimal recipe

- **WHEN** a signed-in user saves a recipe with only a non-empty title
- **THEN** the recipe is persisted without requiring any other recipe detail

#### Scenario: Edit existing recipe details

- **WHEN** the owner opens an existing recipe for editing
- **THEN** its saved details are populated in the form
- **AND** the owner can change or clear optional details and save them

#### Scenario: Existing name-only recipe

- **WHEN** the owner edits a recipe created before these details were supported
- **THEN** its existing name is preserved as the title and optional fields are empty

#### Scenario: Optional rating and difficulty

- **WHEN** a user creates a recipe without selecting a rating or difficulty
- **THEN** neither field is assigned a default value
- **AND** a selected rating can later be cleared

#### Scenario: Star rating and difficulty choices

- **WHEN** a user selects a rating or difficulty
- **THEN** a rating is selected using a one-to-five-star control and can be cleared
- **AND** the large star control is left-aligned and vertically centered within
  the height of a standard input
- **AND** difficulty is selected from a horizontal segmented control for easy,
  medium, or hard
- **AND** the difficulty field retains a visible label and its segmented
  control matches the height of the standard input controls
- **AND** no action to clear a selected difficulty is offered

#### Scenario: Free-text quantities and times

- **WHEN** a user enters servings, preparation time, cooking time, or rest time
- **THEN** the system accepts and preserves text rather than requiring a number

#### Scenario: Responsive two-column recipe form

- **WHEN** a user views the recipe form on a desktop-sized screen
- **THEN** the recipe details, ingredients, and preparation use a two-column layout
- **AND** the source field spans the form width
- **WHEN** a user views the recipe form on a narrow screen
- **THEN** the form sections stack in one column

### Requirement: Manage recipe ingredients

The system SHALL allow an ordered list of ingredients to be added, edited,
removed, and reordered. Each ingredient SHALL have a non-empty name and MAY
have a free-text amount and a predefined unit. The editor SHALL present the
ingredients in a table with an automatically available empty row and no
explicit add button. The table columns SHALL be ordered amount, unit, and
ingredient name, without a visible heading for row actions. Ingredients SHALL
be reorderable by dragging the row with pointer, touch, or keyboard, without a
visible drag handle. The table SHALL fit its available width without
horizontal scrolling.

#### Scenario: Add an ingredient row automatically

- **WHEN** a user enters any value in the empty ingredient row
- **THEN** another empty row becomes available
- **AND** the empty row's ingredient field spans the ingredient and action
  columns without displaying an action cell
- **AND** an untouched empty row is not saved or treated as an unsaved change
- **AND** an incomplete entered row still requires a name

#### Scenario: Recipe without ingredients

- **WHEN** a user saves a recipe without any ingredient rows
- **THEN** the recipe can be saved

#### Scenario: Ingredient without a name

- **WHEN** a user attempts to save an ingredient without a non-empty name
- **THEN** the system rejects the save and identifies the invalid ingredient

#### Scenario: Reorder ingredients

- **WHEN** a user drags an ingredient to a new position and saves the recipe
- **THEN** reopening the recipe preserves the new order and ingredient values
- **AND** the empty row cannot be dragged or reordered
- **AND** clicking or typing in fields, selecting a unit, and removing an
  ingredient do not start a drag

#### Scenario: Ingredient table on a narrow screen

- **WHEN** the ingredient table is displayed in a narrow form column
- **THEN** all columns and row actions fit without horizontal scrolling

#### Scenario: Ingredient with no amount or unit

- **WHEN** a user saves a named ingredient without an amount or unit
- **THEN** the ingredient is saved without either value

### Requirement: Choose predefined categories and units

The system SHALL offer the legacy category and unit lists, including their
category hierarchy. A recipe SHALL have at most one category, and each
ingredient SHALL have at most one unit; both are optional.

#### Scenario: Categories

- **WHEN** a user chooses a category
- **THEN** the available categories are Hauptgerichte, Suppen, Salate, Desserts, Fingerfood / Snacks, Kuchen, Torte, Kekse, Getränke, and Sonstiges
- **AND** Dips, Marmeladen, and Saucen are available as children of Sonstiges

#### Scenario: Units

- **WHEN** a user chooses an ingredient unit
- **THEN** the available units are B, Bl, Bd, Dose, EL, g, kg, l, ml, Msp, Pk, Prise, St, Stange, Tas, TL, and Würfel
- **AND** the user can choose no unit

#### Scenario: Reject unknown choices

- **WHEN** a request contains a category or unit outside the predefined lists
- **THEN** the server rejects the invalid recipe data

### Requirement: Manage personal recipe tags

The system SHALL let users add and remove freely entered tags and suggest tags
already used in their own recipes. Suggestions SHALL NOT disclose another
user's tags.

#### Scenario: Create and reuse a tag

- **WHEN** a user saves a recipe with a new tag and later edits a recipe
- **THEN** that tag is available as a suggestion

#### Scenario: Another user's tag

- **WHEN** a tag occurs only in another user's recipes
- **THEN** it is not suggested to the current user

### Requirement: Edit formatted preparation

The system SHALL provide a single Jodit rich-text preparation field with
controls for bold, italic, underline, and ordered and unordered lists. It SHALL
preserve supported formatting when the recipe is reopened and prevent unsafe
content from being rendered. The editor SHALL fill the available form width,
and list markers SHALL be visible while editing.

#### Scenario: Save formatted preparation

- **WHEN** a user saves formatted preparation text with a list
- **THEN** reopening the recipe retains the text and supported formatting

#### Scenario: Show list markers across the available width

- **WHEN** a user creates an ordered or unordered list in the preparation field
- **THEN** the corresponding list markers are visible
- **AND** the editor fills the available form width

#### Scenario: Unsafe formatted content

- **WHEN** submitted preparation content contains executable or otherwise unsafe markup
- **THEN** the system prevents that content from executing when the recipe is edited or displayed

### Requirement: Manage a recipe image

The system SHALL allow an optional recipe image to be uploaded, replaced, and
removed. It SHALL accept JPEG, PNG, GIF, and WebP uploads of at most 10 MiB and
store the selected file unchanged, including its original format and metadata.

#### Scenario: Change or remove the selected image

- **WHEN** a recipe image is selected or already saved
- **THEN** the form shows its preview instead of the upload area
- **AND** provides separate actions to change or remove the image

#### Scenario: Choose or drop an image

- **WHEN** a user adds or replaces a recipe image
- **THEN** the form allows selecting a supported image or dropping it onto the upload area

#### Scenario: Upload an image

- **WHEN** a user saves a valid image with a recipe
- **THEN** the image is saved with the recipe without altering its bytes

#### Scenario: Replace or remove an image

- **WHEN** the owner replaces or removes a recipe image and saves
- **THEN** reopening the recipe shows the replacement or no image, respectively

#### Scenario: Invalid image

- **WHEN** an image is larger than 10 MiB, corrupt, or not a supported format
- **THEN** saving is rejected with a visible error
- **AND** the previously saved recipe and image remain unchanged

#### Scenario: Private image access

- **WHEN** a user requests an image belonging to another user
- **THEN** the image is not disclosed
- **AND** authenticated image responses are not stored in browser or intermediary caches

### Requirement: Edit owned recipes safely

The system SHALL allow users to edit only their own recipes and SHALL validate
all submitted data on the server. Saving a recipe and its image changes SHALL
be atomic; failures SHALL be reported without falsely reporting success.

#### Scenario: Edit another user's recipe

- **WHEN** a user attempts to read or edit a recipe owned by another user
- **THEN** the recipe is neither disclosed nor modified

#### Scenario: Save failure

- **WHEN** any part of saving the recipe or its image fails
- **THEN** no part of the attempted update is persisted
- **AND** the user sees an error and retains the unsaved form data

#### Scenario: Switch sessions during editing

- **WHEN** the authenticated session changes while a recipe form is open
- **THEN** the previous user's recipe data and pending responses cannot populate or modify the new session

### Requirement: Detect concurrent recipe edits

The system SHALL reject a save if the recipe has changed since the version
loaded into the form. It SHALL visibly report the conflict, preserve unsaved
form data, and allow the user to deliberately reload the saved version.

#### Scenario: Concurrent update

- **WHEN** two sessions edit the same version and one saves before the other
- **THEN** the later save is rejected without changing the saved recipe or image
- **AND** the later editor's unsaved values remain available

#### Scenario: Edit the same recipe again after saving

- **WHEN** the owner saves an edit and reopens the same recipe
- **THEN** the form loads the current saved version rather than the completed draft
- **AND** a subsequent edit can be saved using that version

#### Scenario: Reload after conflict

- **WHEN** the user deliberately reloads the stored version after a conflict
- **THEN** the form displays the current saved recipe
- **AND** the user is warned before their unsaved values are discarded

### Requirement: Navigate recipe forms

The system SHALL provide creation and editing access from the existing recipe
list, return to that list and show success after a successful save, and
confirm before discarding unsaved changes during in-app navigation. The
application SHALL NOT request a browser unload confirmation. Creation SHALL
use `/new`, and editing a recipe SHALL use `/:id/edit`.

#### Scenario: Edit from the existing list

- **WHEN** a user chooses to edit a recipe from the existing list
- **THEN** the corresponding recipe editor opens
- **AND** the browser URL is `/:id/edit`

#### Scenario: Create from a dedicated route

- **WHEN** a signed-in user opens `/new`
- **THEN** the application displays the recipe creation form

#### Scenario: Successful save

- **WHEN** a user successfully creates or edits a recipe
- **THEN** the application returns to the existing list and shows success

#### Scenario: Leave with unsaved changes

- **WHEN** a user attempts to leave a changed form using in-app navigation
- **THEN** the application asks for confirmation before discarding the changes
- **AND** cancelling the confirmation retains the form data

#### Scenario: Reload or close a changed form

- **WHEN** a user reloads the page or closes the tab with unsaved changes
- **THEN** the application does not request a browser unload confirmation
- **AND** the unsaved changes may be lost

### Requirement: Preserve the current page during session revalidation

The system SHALL keep the current signed-in route and its in-memory state
mounted while revalidating an unchanged session after a tab becomes visible.
Private content SHALL remain hidden until verification completes, and content
from a previous session SHALL NOT be shown after the session changes.

#### Scenario: Return to a tab with the same session

- **WHEN** the user returns to a hidden tab and the session is unchanged
- **THEN** the current route and unsaved form state remain mounted
- **AND** the route is shown again after session verification
