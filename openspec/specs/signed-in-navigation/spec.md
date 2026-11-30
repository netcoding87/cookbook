# signed-in-navigation Specification

## Purpose

Provide a compact, accessible signed-in navigation with recognizable Cookbook
branding and access to account actions.

## Requirements

### Requirement: Signed-in header

The signed-in application SHALL show a cooking pot vector icon and the title
Cookbook on the left, with the existing appearance selector immediately to the
left of an avatar menu on the right. It SHALL NOT display the user's email
address as persistent header text.
The header SHALL remain visible while signed-in routes load. Private content
SHALL remain hidden until the current session is verified.

#### Scenario: Signed-in header is displayed

- **WHEN** a signed-in user opens the application
- **THEN** the header presents the Cookbook branding, appearance selector, and avatar menu in that order
- **AND** the user's email address is not persistently displayed in the header

#### Scenario: Small screen

- **WHEN** the signed-in application is displayed on a small screen
- **THEN** the header controls remain visible and usable without horizontal overflow

### Requirement: Avatar account menu

The avatar SHALL open an accessible menu containing settings and sign-out.
Account deletion SHALL NOT be a persistent header action.

#### Scenario: Open settings

- **WHEN** a signed-in user selects settings from the avatar menu
- **THEN** the settings page is displayed

#### Scenario: Sign out

- **WHEN** a signed-in user selects sign-out from the avatar menu
- **THEN** the existing sign-out flow ends their session

#### Scenario: Keyboard navigation

- **WHEN** a user operates the avatar menu with a keyboard
- **THEN** they can open the menu, select an action, and dismiss it

### Requirement: Cookbook favicon

The application SHALL use the cooking pot vector icon as its browser favicon.

#### Scenario: Open the application

- **WHEN** a browser displays the application tab
- **THEN** it can display the Cookbook vector favicon
