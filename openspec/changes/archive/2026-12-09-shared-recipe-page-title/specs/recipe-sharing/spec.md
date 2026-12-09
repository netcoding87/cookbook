## ADDED Requirements

### Requirement: Identify shared recipes in page metadata

The system SHALL identify an available shared recipe by its current name in
the browser page title and Open Graph title. Both titles SHALL use the format
`Cookbook - <recipe name>` and SHALL be present in the initial HTML response
without requiring JavaScript.

#### Scenario: Open an enabled shared recipe

- **WHEN** a visitor or link-preview client requests an enabled share link
- **THEN** the HTML page title and Open Graph title contain the current recipe name
- **AND** the recipe name is safely encoded for its HTML context

#### Scenario: Open a shared recipe after renaming it

- **WHEN** the owner renames a shared recipe and a visitor requests its link again
- **THEN** the response titles contain the latest saved name

#### Scenario: Open an unavailable shared recipe

- **WHEN** a visitor requests an invalid, disabled, or deleted share link
- **THEN** the response does not disclose a recipe name in its metadata
- **AND** the page title is the generic `Cookbook`

#### Scenario: Shared recipe lookup fails

- **WHEN** a shared recipe cannot be loaded due to an error
- **THEN** metadata does not disclose a recipe name or claim that a recipe is available
- **AND** the failure is reported rather than presented as an unavailable link

#### Scenario: Navigate between pages

- **WHEN** a visitor navigates between shared recipes or away from a shared recipe
- **THEN** the browser title reflects the current page rather than a previously viewed recipe

#### Scenario: Protect shared metadata

- **WHEN** a shared recipe HTML response is returned
- **THEN** existing no-store, no-referrer, and noindex protections remain in effect
- **AND** the share token is not added to page metadata or logs
