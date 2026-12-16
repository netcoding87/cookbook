# loading-presentation Specification

## Purpose

Present consistently and accessibly that a page, section, or lazily loaded
field is waiting for its content, without plain text placeholders or layout
jumps.

## Requirements

### Requirement: Indicate page loading with a centered spinner

While a page cannot show any of its own content because it is waiting for
data, the application SHALL show a centered spinner in the page's content
area. Navigation that is already available on that page MAY remain visible.

#### Scenario: Recipe editor loads a recipe

- **WHEN** the edit form of a recipe is opened and the recipe is still being loaded
- **THEN** a centered spinner is shown instead of the form
- **AND** no plain loading text is shown

#### Scenario: Reading view before the first synchronization

- **WHEN** a recipe is opened directly before the session's recipes have been synchronized
- **THEN** the action to return to the recipes remains visible
- **AND** a centered spinner is shown below it until the recipe can be displayed

#### Scenario: Shared recipe loads

- **WHEN** a visitor opens a share link and the shared recipe is still being loaded
- **THEN** a centered spinner is shown in the page content

#### Scenario: About page loads its transparency data

- **WHEN** the about page is waiting for its version and changelog data
- **THEN** a centered spinner is shown in place of that content

### Requirement: Indicate section loading inline

While a section inside an already displayed page loads its content, the
application SHALL show a small spinner together with a short status text in
that section and keep the rest of the page usable.

#### Scenario: Dependency inventory loads

- **WHEN** the user expands the dependency inventory on the about page and it is still loading
- **THEN** a small spinner and a status text are shown in that section
- **AND** the rest of the about page remains visible and usable

### Requirement: Reserve space for lazily loaded fields

While a form field's interactive component is still being loaded, the
application SHALL show a placeholder of approximately the field's size, so
the surrounding form does not shift when the component appears.

#### Scenario: Preparation editor loads

- **WHEN** the recipe form is shown before the rich text editor for the preparation has loaded
- **THEN** a placeholder block of the editor's size is shown in its place
- **AND** no plain loading text is shown

### Requirement: Announce loading states accessibly

Every page, section, and field loading state SHALL be exposed to assistive
technologies as a status with a specific description of what is loading.
Animated placeholders SHALL respect the user's reduced motion preference.

#### Scenario: Screen reader user waits for a recipe

- **WHEN** a recipe page shows its loading spinner
- **THEN** assistive technologies can identify a status describing that the recipe is loading

#### Scenario: Reduced motion

- **WHEN** the user prefers reduced motion
- **THEN** placeholder animations are reduced or disabled

### Requirement: Keep button loading states on the button

Loading states of actions SHALL remain on the button that started them, using
its loading state and a text naming the action, and SHALL NOT be replaced by
page or section spinners.

#### Scenario: Saving a recipe

- **WHEN** the user saves a recipe
- **THEN** the save button shows its loading state with a text naming the action
- **AND** the form is not replaced by a page spinner

### Requirement: Indicate pending page changes

When a navigation within the signed-in application cannot show the next page
within a short delay, the application SHALL replace the previous page's
content with the centered page spinner, labelled with what is loading, until
the next page can render. It SHALL NOT keep showing the previous page under
the new address. Once shown, the spinner SHALL remain briefly to avoid flicker.

#### Scenario: Opening the editor from the reading view on a slow connection

- **GIVEN** a signed-in user on a slow connection is viewing a recipe
- **WHEN** the user chooses "Bearbeiten" and the editor cannot be shown within the short delay
- **THEN** the reading view is replaced by a centered spinner announcing that the recipe is loading
- **AND** the recipe form appears once it is ready, with no return to the reading view in between

#### Scenario: Opening a recipe from the overview on a slow connection

- **GIVEN** a signed-in user on a slow connection is viewing the recipe overview
- **WHEN** the user opens a recipe and its reading view cannot be shown within the short delay
- **THEN** the overview is replaced by a centered spinner announcing that the recipe is loading

#### Scenario: Opening the new recipe page on a slow connection

- **WHEN** a signed-in user opens the page for a new recipe and it cannot be shown within the short delay
- **THEN** the previous page is replaced by a centered spinner announcing that the recipe form is loading

#### Scenario: Fast navigation

- **WHEN** the next page can be shown within the short delay
- **THEN** the next page appears directly, without a spinner in between

#### Scenario: Header stays available while the page changes

- **WHEN** a pending page spinner is shown
- **THEN** the signed-in header remains visible and usable

### Requirement: Prepare likely next pages in advance

The signed-in application SHALL start preparing a page's code when the user
shows intent to open it, and SHALL prepare the recipe editor while a recipe's
reading view is displayed. Preparing in advance SHALL NOT load or cache
private recipe data outside the existing synchronization.

#### Scenario: Editing soon after opening a recipe

- **GIVEN** a recipe's reading view has been displayed and its editor has been prepared
- **WHEN** the user chooses "Bearbeiten"
- **THEN** no pending page spinner is needed for the editor's code
- **AND** only the recipe's own loading state is shown, if any
