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
