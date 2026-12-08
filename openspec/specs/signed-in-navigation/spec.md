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

The avatar SHALL open an accessible menu containing settings, an About page,
and sign-out. Account deletion SHALL NOT be a persistent header action.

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

### Requirement: Cookbook favicon

The application SHALL use the cooking pot vector icon as its browser favicon.

#### Scenario: Open the application

- **WHEN** a browser displays the application tab
- **THEN** it can display the Cookbook vector favicon

### Requirement: Stacked signed-in application shell

The signed-in shell SHALL link the Cookbook title to the recipe list and show a
route heading and overlapping theme-aware panel. The header and page background
SHALL use named Chakra UI taupe tokens from Tailwind CSS, with gray tokens
aliasing taupe. The 64px header SHALL have a subtle bottom border and a locally
bundled Gloria Hallelujah wordmark. Route content SHALL fill the panel's inner
width while preserving reference padding and outer gutters.

#### Scenario: Recipe list shell

- **WHEN** a verified user opens the recipe list
- **THEN** the shell shows a Cookbook link and the "Rezepte" route heading
- **AND** the recipe content appears in the overlapping panel

#### Scenario: Route-specific headings

- **WHEN** a verified user opens recipe creation, recipe editing, or settings
- **THEN** the shell displays the corresponding route heading
- **AND** the route content remains inside the shared panel

#### Scenario: Header row matches the reference

- **WHEN** a verified user opens a signed-in route
- **THEN** the header row is 64px tall with reference-aligned responsive
  padding
- **AND** a subtle bottom border separates it from the heading region

#### Scenario: Route content fills the panel

- **WHEN** a verified user opens a signed-in route
- **THEN** the route content uses the panel's full inner width
- **AND** the panel padding and outer page gutters remain responsive

### Requirement: Header actions without primary navigation

The signed-in header SHALL NOT display primary route navigation links. It
SHALL retain the appearance selector and avatar account menu at small and large
screen sizes.

#### Scenario: Header has no primary navigation

- **WHEN** a verified user opens any signed-in route
- **THEN** the Cookbook title links to the recipe list
- **AND** no primary route navigation links are displayed
- **AND** the appearance selector and avatar account menu remain available

### Requirement: Preserve signed-in session behavior

The stacked shell SHALL preserve the existing appearance selector, avatar
menu, sign-out flow, and verified-session content boundary. The shell SHALL
remain visible while a previously verified session is being revalidated, while
private route content remains hidden until verification completes.

#### Scenario: Session revalidation

- **WHEN** a previously verified session is being revalidated
- **THEN** the signed-in shell remains visible
- **AND** private route content remains hidden until the session is verified
