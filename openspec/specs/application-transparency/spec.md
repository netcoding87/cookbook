# application-transparency Specification

## Purpose

Make deployed application changes and the software components used to build the application discoverable to signed-in users through a dedicated About page.

## Requirements

### Requirement: Show deployed build version

The About page SHALL identify the deployed build by its build date and short source commit identifier. When photo recognition is configured, the About page SHALL also show the identifier of the configured recognition model alongside the build information. It SHALL NOT show any other recognition settings, such as the service address, credentials or limits.

#### Scenario: View deployed version

- **WHEN** a signed-in user opens the About page in a deployed build
- **THEN** the page shows the build date and short source commit identifier for that build

#### Scenario: Recognition model configured

- **WHEN** photo recognition is configured and a signed-in user opens the About page
- **THEN** the build information includes the configured recognition model identifier
- **AND** no recognition service address, credential or limit is shown or delivered to the browser

#### Scenario: Recognition not configured

- **WHEN** photo recognition is not configured, including when only a model identifier is set without a valid service address
- **THEN** the build information shows no recognition model entry

#### Scenario: Recognition model unavailable to signed-out requests

- **WHEN** a request without a valid session asks for the recognition model
- **THEN** the request is rejected and no model identifier is returned

#### Scenario: Runtime information cannot be loaded

- **WHEN** the recognition model information cannot be loaded
- **THEN** the page reports that the build information is unavailable and offers a retry instead of omitting the entry silently

### Requirement: Show functionality changelog

The About page SHALL show an automatically generated changelog of feature and fix commits from the full Git history available to the deployed build, ordered newest first and grouped by commit date. Initially, it SHALL show at most the 10 newest entries. A signed-in user SHALL be able to request older entries in batches of 10. The changelog SHALL make clear that entries are not limited to changes since the latest deployment and are not grouped by release.

#### Scenario: View functionality changes

- **WHEN** a signed-in user opens the About page
- **THEN** the page shows feature and fix commit entries with their commit dates, newest first

#### Scenario: Understand changelog scope

- **WHEN** a signed-in user views the changelog
- **THEN** the page explains that it covers the available project history and may include changes already present in earlier deployments

#### Scenario: Request older changes

- **WHEN** more than 10 changelog entries are available and a signed-in user requests older changes
- **THEN** the next 10 older entries are shown, or all remaining entries if fewer than 10 remain

#### Scenario: No matching commits

- **WHEN** the generated changelog contains no feature or fix commits
- **THEN** the page communicates that there are no listed changes

### Requirement: Show complete software bill of materials

The About page SHALL provide a human-readable inventory of all software components in the deployed application's CycloneDX software bill of materials, including transitive dependencies, component versions, and available license information. When the inventory is opened, it SHALL show all components without applying the changelog's display limit.

#### Scenario: View complete software inventory

- **WHEN** a signed-in user opens the software inventory on the About page
- **THEN** the page lists every component in the deployed application's CycloneDX bill of materials with its version and available license information, without pagination or truncation

#### Scenario: Inventory is unavailable

- **WHEN** the software bill of materials cannot be loaded
- **THEN** the page reports that the inventory is unavailable instead of displaying an empty or successful-looking result
