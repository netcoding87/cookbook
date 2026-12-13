# Spec Delta

## MODIFIED Requirements

### Requirement: Import structured recipe data from external pages

The system SHALL import external pages that publish schema.org `Recipe` data as
JSON-LD and SHALL map it onto the recipe fields. Pages without such data SHALL
be reported as unsupported. The page link SHALL become the recipe source unless
it is a Cookbook share link of another instance.

#### Scenario: Import a page with recipe data

- **WHEN** a user imports a page that contains schema.org `Recipe` JSON-LD
- **THEN** the draft contains the recipe name, servings, preparation, cooking
  and rest times, ingredients, and preparation steps found on the page
- **AND** the source field contains the imported link

#### Scenario: Page with several data blocks

- **WHEN** a page contains several JSON-LD blocks or a graph of items
- **THEN** the first item of type `Recipe` is imported

#### Scenario: Page without recipe data

- **WHEN** a page contains no schema.org `Recipe` JSON-LD
- **THEN** the user is told that the page is not supported
- **AND** the form content remains unchanged

#### Scenario: Present preparation steps

- **WHEN** recipe steps are imported as text, steps, or sections of steps
- **THEN** the draft shows them as formatted preparation in their original order
- **AND** the preparation is sanitized like manually entered preparation

#### Scenario: Present durations

- **WHEN** the page provides preparation, cooking, or rest durations
- **THEN** the draft shows them as readable German durations such as `1 Std. 30 Min.`

#### Scenario: Leave unmappable fields empty

- **WHEN** imported data has no reliable equivalent, such as category,
  difficulty, rating, or keywords on pages that are not Cookbook share links
- **THEN** the corresponding fields remain empty for the user to complete

#### Scenario: Import a share link of another Cookbook instance

- **WHEN** a user imports a link whose path has the form of a Cookbook share
  link but whose origin is not this instance
- **THEN** it is imported like any other external page
- **AND** the source field contains the web link the structured data names as
  the recipe's basis, or remains empty
- **AND** the share link or token is not written into any recipe field
- **AND** the draft contains the tags published as keywords
- **AND** the draft contains the category if its published name matches one
  of this instance's categories, and otherwise leaves it empty
