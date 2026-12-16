# Spec Delta

## ADDED Requirements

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
