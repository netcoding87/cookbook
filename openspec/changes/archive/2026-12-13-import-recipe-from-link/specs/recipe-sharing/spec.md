# Spec Delta

## MODIFIED Requirements

### Requirement: Offer an account entry point below shared recipes

The shared-recipe page SHALL offer visitors a discreet way to reach account registration or sign-in below successfully loaded recipe content, separated from it by a horizontal divider matching the signed-in recipe-sharing section.

#### Scenario: Read an available shared recipe

- **WHEN** a visitor without a verified session opens an enabled share link
- **THEN** a subtle account prompt appears below the recipe content
- **AND** a horizontal divider matching the signed-in recipe-sharing section separates the prompt from the recipe content
- **AND** its link leads to the application entry point where the visitor can sign in or switch to registration
- **AND** after successful authentication the visitor arrives at the application home page

#### Scenario: Read an available shared recipe while signed in

- **WHEN** a visitor with a verified session opens an enabled share link
- **THEN** the action to add the recipe to their own recipes appears below the recipe content in place of the account prompt
- **AND** the same horizontal divider separates it from the recipe content

#### Scenario: Shared recipe is unavailable or fails to load

- **WHEN** a visitor opens an unavailable share link or recipe loading fails
- **THEN** neither the account prompt nor its horizontal divider is shown

## ADDED Requirements

### Requirement: Add a shared recipe to one's own recipes

The shared-recipe page SHALL offer signed-in visitors an action that opens the
page for creating a new recipe, which imports the shared recipe automatically
through the recipe import as an unsaved draft. The page SHALL NOT disclose account information.

#### Scenario: Add a shared recipe

- **WHEN** a signed-in visitor chooses to add a shared recipe to their recipes
- **THEN** the recipe form for a new recipe opens with the shared recipe's content
- **AND** nothing is saved until the visitor saves the form

#### Scenario: Keep the token out of addresses

- **WHEN** the visitor adds a shared recipe
- **THEN** the share token does not appear in the address of the opened recipe form

#### Scenario: Shared recipe becomes unavailable

- **WHEN** the share is disabled or the recipe is deleted before the import completes
- **THEN** the visitor is told on the creation page that the shared recipe is unavailable
- **AND** the recipe form stays empty and the visitor can retry or enter a link

#### Scenario: Signed-out visitor

- **WHEN** a visitor without a verified session opens an enabled share link
- **THEN** no add action is shown and no account information is requested or disclosed
