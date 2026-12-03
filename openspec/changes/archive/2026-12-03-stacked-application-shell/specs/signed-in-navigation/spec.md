# Signed-in Navigation

## ADDED Requirements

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
