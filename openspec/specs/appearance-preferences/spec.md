# appearance-preferences Specification

## Purpose

Let users choose an application appearance that remains consistent before and
after authentication on the same browser.

## Requirements

### Requirement: Select an application appearance

The application SHALL provide system, light, and dark appearance choices on
the authentication screen and in the signed-in application.

#### Scenario: Choose a fixed appearance

- **WHEN** a user selects light or dark appearance
- **THEN** the selected appearance is applied throughout the application

#### Scenario: Choose system appearance

- **WHEN** a user selects system appearance
- **THEN** the application follows the operating system appearance, including subsequent changes

### Requirement: Persist the browser's appearance choice

The application SHALL persist the selected appearance in the current browser
and SHALL default to system when no choice is stored.

#### Scenario: First visit

- **WHEN** a browser has no stored appearance choice
- **THEN** the application uses system appearance

#### Scenario: Appearance persists across authentication and reload

- **WHEN** a user selects an appearance and signs in or reloads the application in the same browser
- **THEN** the selected appearance remains active

### Requirement: Use a terracotta primary palette

The application SHALL use a cohesive terracotta palette for primary actions
instead of green in both light and dark appearances.

#### Scenario: Primary action in either appearance

- **WHEN** a primary action is displayed in light or dark appearance
- **THEN** it uses the terracotta primary palette with legible contrast
