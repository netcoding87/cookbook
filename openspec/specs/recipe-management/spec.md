# recipe-management Specification

## Purpose

Persistently manage recipes with unique identities and synchronize their
changes between users.

## Requirements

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

### Requirement: Display errors

The system SHALL visibly report errors when loading, creating, and deleting recipes.
Synchronization errors SHALL be scoped to the current session and SHALL NOT
remain visible after synchronization has recovered.

#### Scenario: Saving fails

- **WHEN** a recipe cannot be saved
- **THEN** the error is displayed and no persistent success is falsely reported

#### Scenario: Change sessions after a synchronization error

- **WHEN** a new session starts after a previous session experienced a synchronization error
- **THEN** the previous session's error is not displayed as an error of the new session

#### Scenario: Synchronization recovers

- **WHEN** recipe synchronization recovers from an error in the current session
- **THEN** its synchronization error is cleared

#### Scenario: Recoverable synchronization conflict

- **WHEN** the synchronization service requires a normal refetch of a recipe stream
- **THEN** the system retries synchronization without presenting that conflict as a permanent failure

### Requirement: Delete recipes when an account is deleted

The system SHALL permanently delete all of a user's recipes when their account
is deleted.

#### Scenario: Delete associated recipes

- **WHEN** a user deletes their account
- **THEN** all recipes owned by that user are permanently deleted
- **AND** those recipes can no longer be accessed through the application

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

The system SHALL allow ingredients to be added, edited, removed, and reordered.
Each ingredient SHALL have a non-empty name and MAY have a free-text amount and
predefined unit. The editor SHALL show ingredients in a width-fitting table
ordered amount, unit, and name, with an automatically available empty row, no
explicit add button or row-action heading, and reordering by pointer, touch, or
keyboard without a visible drag handle.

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

The system SHALL offer the predefined category and unit lists, including
their category hierarchy. A recipe SHALL have at most one category, and each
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

- **WHEN** a user requests an image belonging to another user through the private image interface
- **THEN** the image is not disclosed
- **AND** authenticated image responses are not stored in browser or intermediary caches

#### Scenario: Shared image access

- **WHEN** a visitor requests the image of an explicitly shared recipe through its enabled share link
- **THEN** the public sharing interface serves the image without original metadata

### Requirement: Edit owned recipes safely

The system SHALL allow users to edit only their own recipes and SHALL validate
all submitted data on the server. Saving a recipe and its image changes SHALL
be atomic; failures SHALL be reported without falsely reporting success.

#### Scenario: Edit another user's recipe

- **WHEN** a user attempts to read or edit a recipe owned by another user through the private recipe interface
- **THEN** the recipe is neither disclosed nor modified

#### Scenario: Read a shared recipe

- **WHEN** a visitor uses an enabled share link for another user's recipe
- **THEN** the recipe is available read-only through the public sharing interface
- **AND** the visitor cannot modify it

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

### Requirement: Preserve the current page during session revalidation

The system SHALL keep the current signed-in route and its in-memory state
mounted while revalidating an unchanged session after a tab becomes visible.
Private content SHALL remain hidden until verification completes, and content
from a previous session SHALL NOT be shown after the session changes.

#### Scenario: Return to a tab with the same session

- **WHEN** the user returns to a hidden tab and the session is unchanged
- **THEN** the current route and unsaved form state remain mounted
- **AND** the route is shown again after session verification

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

### Requirement: Read synchronized recipes during synchronization failures

When recipe synchronization fails, the system SHALL allow read-only access to
recipes previously synchronized in the current verified session and SHALL
explain that they may be out of date. It SHALL NOT display private recipe
content when the current session cannot be verified. Synchronization SHALL be
treated as failing when the synchronization service cannot be reached or
answers with a server error, not only when it rejects the request.

#### Scenario: Previously synchronized recipes remain available

- **WHEN** synchronization fails after recipes have been synchronized in the current verified session
- **THEN** the recipe overview continues to show those recipes with a visible synchronization warning
- **AND** the user can open their already synchronized recipe details without requiring a successful fresh recipe request
- **AND** the details are identified as potentially out of date

#### Scenario: Synchronization service becomes unreachable

- **WHEN** the synchronization service stops answering or answers with a server error after recipes have been synchronized in the current verified session
- **THEN** the synchronization warning appears without requiring a page reload
- **AND** the previously synchronized recipes remain readable
- **AND** recipe and sharing changes become unavailable

#### Scenario: The application cancels synchronization itself

- **WHEN** the application cancels a synchronization request, for example when the session ends
- **THEN** this is not reported as a synchronization failure

#### Scenario: Synchronization fails before recipes are available

- **WHEN** synchronization fails before any recipe data has been successfully synchronized for the current session
- **THEN** the overview shows an error rather than a successful empty state
- **AND** it does not display data from another session

#### Scenario: Session verification fails

- **WHEN** the current session cannot be verified, including when the browser reports it is offline
- **THEN** private recipe content remains hidden until verification succeeds
- **AND** any in-memory draft belonging to that unchanged session is preserved

#### Scenario: Synchronization recovers

- **WHEN** synchronization catches up again for the current verified session
- **THEN** the synchronization warning clears and current recipe data is shown
- **AND** normal recipe actions become available again

### Requirement: Prevent recipe changes during synchronization failures

The application SHALL prevent new recipe creation, editing, deletion, and
sharing changes during a synchronization failure. A recipe form already open
SHALL retain its draft and allow local editing, but SHALL NOT submit changes
until synchronization has recovered.

#### Scenario: User attempts a change during a synchronization failure

- **WHEN** synchronization is failing for the current session
- **THEN** creation, opening a new editing session, deletion, and changing sharing state are unavailable
- **AND** direct navigation or form submission cannot bypass these restrictions

#### Scenario: Synchronization fails while editing

- **WHEN** synchronization fails while a recipe form is already open
- **THEN** the user's current draft remains available for local editing
- **AND** saving is unavailable until synchronization recovers
- **AND** no automatic save occurs when synchronization recovers

#### Scenario: A draft is saved after recovery

- **WHEN** the user saves an existing draft after synchronization recovers
- **THEN** the normal revision conflict checks still apply
- **AND** a conflict preserves the unsaved draft

#### Scenario: A previously submitted change is still pending

- **WHEN** synchronization fails after a recipe or sharing change was submitted
- **THEN** the application does not start another blocked change or report an unconfirmed success
- **AND** the outcome of the submitted change is reported according to its actual result

#### Scenario: A submitted change is stored but not yet synchronized

- **WHEN** the server confirmed a submitted recipe save or deletion but synchronization does not deliver that change in time
- **THEN** the application reports that the change was stored and will appear once synchronization works again
- **AND** it does not show an internal technical error message
- **AND** the change is not offered for resubmission
- **AND** the recipe list shows the stored change after synchronization recovers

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
