# Spec Delta

## Purpose

Make deployed application changes and the software components used to build the application discoverable to signed-in users through a dedicated About page.

## ADDED Requirements

### Requirement: Show deployed build version

The About page SHALL identify the deployed build by its build date and short source commit identifier.

#### Scenario: View deployed version

- **WHEN** a signed-in user opens the About page in a deployed build
- **THEN** the page shows the build date and short source commit identifier for that build

### Requirement: Show functionality changelog

The About page SHALL show an automatically generated changelog of feature and fix commits, ordered newest first and grouped by commit date.

#### Scenario: View functionality changes

- **WHEN** a signed-in user opens the About page
- **THEN** the page shows feature and fix commit entries with their commit dates, newest first

#### Scenario: No matching commits

- **WHEN** the generated changelog contains no feature or fix commits
- **THEN** the page communicates that there are no listed changes

### Requirement: Show complete software bill of materials

The About page SHALL provide a human-readable inventory of all software components in the deployed application's CycloneDX software bill of materials, including transitive dependencies, component versions, and available license information.

#### Scenario: View software components

- **WHEN** a signed-in user opens the software inventory on the About page
- **THEN** the page lists every component in the deployed application's CycloneDX bill of materials with its version and available license information

#### Scenario: Inventory is unavailable

- **WHEN** the software bill of materials cannot be loaded
- **THEN** the page reports that the inventory is unavailable instead of displaying an empty or successful-looking result
