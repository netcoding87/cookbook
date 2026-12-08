# Spec Delta

## MODIFIED Requirements

### Requirement: Avatar account menu

The avatar SHALL open an accessible menu containing settings, an About page, and sign-out. Account deletion SHALL NOT be a persistent header action.

#### Scenario: Open settings

- **WHEN** a signed-in user selects settings from the avatar menu
- **THEN** the settings page is displayed

#### Scenario: Open About page

- **WHEN** a signed-in user selects “About Cookbook” from the avatar menu
- **THEN** the About page is displayed

#### Scenario: Sign out

- **WHEN** a signed-in user selects sign-out from the avatar menu
- **THEN** the existing sign-out flow ends their session

#### Scenario: Keyboard navigation

- **WHEN** a user operates the avatar menu with a keyboard
- **THEN** they can open the menu, select an action, and dismiss it
