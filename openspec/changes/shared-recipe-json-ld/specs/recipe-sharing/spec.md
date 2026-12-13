# Spec Delta

## MODIFIED Requirements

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
- **AND** the share token is not added to page metadata or logs, except in
  the image link of the shared recipe's structured data

## ADDED Requirements

### Requirement: Publish shared recipes as structured data

The system SHALL include an available shared recipe as schema.org `Recipe`
JSON-LD in the initial HTML of its shared page, without requiring JavaScript.
The data SHALL contain only content that is visible on the shared page and
SHALL NOT contain the rating or information about the owner.

#### Scenario: Open an enabled shared recipe

- **WHEN** a visitor or another program requests an enabled share link
- **THEN** the HTML contains one schema.org `Recipe` JSON-LD block
- **AND** it contains the recipe's current name, subtitle as description,
  category name, tags as keywords, servings, ingredients, and preparation steps

#### Scenario: Publish durations

- **WHEN** a preparation or cooking time can be read as a duration, such as
  `1 Std. 30 Min.` or `45 Minuten`
- **THEN** the structured data contains it as an ISO 8601 duration
- **AND** a time that cannot be read as a duration is left out

#### Scenario: Publish ingredients

- **WHEN** the shared recipe has ingredients
- **THEN** each ingredient appears as one text in the recipe's order, made of
  amount, unit name, and ingredient name

#### Scenario: Publish preparation steps

- **WHEN** the shared recipe has a preparation
- **THEN** each paragraph or list item appears as one step in its original order
- **AND** the steps contain plain text without markup

#### Scenario: Publish the image

- **WHEN** the shared recipe has an image
- **THEN** the structured data links to the shared image by an absolute link
- **AND** the image is served without its original metadata

#### Scenario: Publish the original source

- **WHEN** the shared recipe's source is a web link
- **THEN** the structured data names it as the recipe's basis
- **AND** a source that is not a web link is left out

#### Scenario: Unavailable or failing share link

- **WHEN** a share link is invalid, disabled, or deleted, or the lookup fails
- **THEN** the HTML contains no recipe structured data

#### Scenario: Encode recipe text safely

- **WHEN** recipe text contains characters that could end the script block or
  inject markup
- **THEN** the structured data is encoded so the page markup is unaffected
  and the text is preserved
