# Spec Delta

## ADDED Requirements

### Requirement: Offer an account entry point below shared recipes

The shared-recipe page SHALL offer visitors a discreet way to reach account registration or sign-in below successfully loaded recipe content, separated from it by a horizontal divider matching the signed-in recipe-sharing section.

#### Scenario: Read an available shared recipe

- **WHEN** a visitor opens an enabled share link
- **THEN** a subtle account prompt appears below the recipe content
- **AND** a horizontal divider matching the signed-in recipe-sharing section separates the prompt from the recipe content
- **AND** its link leads to the application entry point where the visitor can sign in or switch to registration
- **AND** after successful authentication the visitor arrives at the application home page

#### Scenario: Shared recipe is unavailable or fails to load

- **WHEN** a visitor opens an unavailable share link or recipe loading fails
- **THEN** neither the account prompt nor its horizontal divider is shown
