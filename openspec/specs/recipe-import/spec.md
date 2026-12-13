# recipe-import Specification

## Purpose

Let signed-in users create a recipe from an existing source instead of typing
it by hand, by turning the source into an editable draft they review before
saving.

## Requirements

### Requirement: Start a link import

The system SHALL offer the link import on the page for creating a new recipe,
above the recipe form, as a discreet entry that opens a dialog for the link.
The system SHALL NOT offer the import when editing an existing recipe. The
system SHALL accept only absolute `http` or `https` links and SHALL reject
other input before contacting any page.

#### Scenario: Create action remains unchanged

- **WHEN** a signed-in user selects "Rezept anlegen" in the recipe overview
- **THEN** an empty recipe creation form opens as before
- **AND** the overview offers no separate import action

#### Scenario: Open the import on the creation page

- **WHEN** a signed-in user opens the page for creating a new recipe
- **THEN** a discreet entry "Aus Link importieren" appears above the recipe form
- **WHEN** the user selects it
- **THEN** a dialog with a field for the link and an action to start the import opens without leaving the page

#### Scenario: Editing an existing recipe

- **WHEN** a signed-in user edits an existing recipe
- **THEN** no import entry is shown

#### Scenario: Cancel the import dialog

- **WHEN** the user closes the import dialog before starting an import
- **THEN** no page is requested and the form remains unchanged

#### Scenario: Invalid link

- **WHEN** the user submits text that is not an absolute `http` or `https` link
- **THEN** an inline message explains that the link is invalid
- **AND** no page is requested

#### Scenario: Import in progress

- **WHEN** an import is running
- **THEN** the user sees that it is in progress and cannot start it a second time

### Requirement: Review an imported recipe before saving

A successful import SHALL fill the recipe form for a new recipe with the
imported data, replacing its whole content including the image. The system
SHALL NOT save anything until the user saves the form. The prefilled form
SHALL count as unsaved changes. The import entry SHALL stay available so that
the user can import another link.

#### Scenario: Successful import

- **WHEN** an import succeeds
- **THEN** the recipe form for the new recipe shows the imported values
- **AND** no recipe has been saved yet
- **AND** the import dialog closes and the import entry remains available above the form

#### Scenario: Save the imported recipe

- **WHEN** the user saves the prefilled form
- **THEN** the recipe and any imported image are saved like a manually created recipe
- **AND** the recipe receives a new ID even if a recipe with the same name exists

#### Scenario: Leave the imported recipe

- **WHEN** the user navigates away from the prefilled form without saving
- **THEN** the user is warned about unsaved changes
- **AND** confirming leaves no saved recipe behind

#### Scenario: Import into an empty or unchanged form

- **WHEN** an import succeeds while the form is empty or unchanged since the last import
- **THEN** the imported values replace the form content without a confirmation

#### Scenario: Import into an edited form

- **WHEN** an import succeeds after the user has edited the form manually
- **THEN** the user is warned before the form content is replaced
- **AND** declining keeps the edited form unchanged

#### Scenario: Replace rather than merge

- **WHEN** an import replaces the form content
- **THEN** every field and the image come from the new import
- **AND** no values of the previous content are kept

### Requirement: Import a shared Cookbook recipe

The system SHALL import an enabled share link of this Cookbook instance from
the stored recipe. The draft SHALL contain the recipe content and image but not
the rating. Importing SHALL NOT change the original recipe or its share.

#### Scenario: Import an enabled share link

- **WHEN** a user imports an enabled share link of this instance
- **THEN** the draft contains the shared recipe's name, subtitle, tags,
  category, difficulty, servings, times, ingredients, preparation, source, and
  image
- **AND** the draft has no rating
- **AND** the original recipe and its sharing state are unchanged

#### Scenario: Import a link to one's own recipe

- **WHEN** an owner imports the share link of their own recipe
- **THEN** the draft is a new recipe and the original recipe remains unchanged

#### Scenario: Unavailable share link

- **WHEN** a user imports an invalid, disabled, or deleted share link of this instance
- **THEN** the user is told that the shared recipe is unavailable
- **AND** no recipe content is disclosed

#### Scenario: Keep the share token out of the recipe

- **WHEN** a shared recipe is imported
- **THEN** the share link or token is not written into any recipe field
- **AND** the source field contains only the original recipe's source, if any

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

### Requirement: Map imported ingredients onto predefined units

The system SHALL split imported ingredient text into amount, unit, and name
where possible, using the predefined units and common German spellings of
them. Ingredient text that cannot be split SHALL be kept in full as the name.

#### Scenario: Recognized unit

- **WHEN** an ingredient reads `200 g Mehl` or `2 Esslöffel Öl`
- **THEN** the draft ingredient has the amount `200` or `2`, the unit `g` or `EL`,
  and the name `Mehl` or `Öl`

#### Scenario: Amount without unit

- **WHEN** an ingredient reads `3 Eier`
- **THEN** the draft ingredient has the amount `3`, no unit, and the name `Eier`

#### Scenario: Unrecognized text

- **WHEN** an ingredient has no recognizable amount or unit, such as `Salz und Pfeffer`
- **THEN** the draft ingredient keeps the full text as its name with no amount and no unit

### Requirement: Import the recipe image

The system SHALL add the source's recipe image to the draft when one is
available. The image SHALL meet the rules for uploaded recipe images and SHALL
contain no original metadata. A failed image import SHALL NOT fail the recipe
import.

#### Scenario: Image available

- **WHEN** the imported source provides a supported image within the size limit
- **THEN** the draft shows the image as a new recipe image
- **AND** the image contains no original metadata

#### Scenario: Image unavailable or invalid

- **WHEN** the image cannot be loaded, is too large, or is not a supported image
- **THEN** the form is filled without an image
- **AND** the user is told that the image could not be imported

### Requirement: Fetch external pages safely

The system SHALL request external pages and images only from the server and
only from public addresses. Requests SHALL be refused when the link or any
redirect resolves to a private, loopback, link-local, or otherwise internal
address, and SHALL be bounded in redirects, time, and size.

#### Scenario: Internal address

- **WHEN** a link or one of its redirects resolves to an internal address
- **THEN** the request is refused and the user is told that the link cannot be imported

#### Scenario: Too many redirects

- **WHEN** a page redirects more often than the allowed limit
- **THEN** the import fails with a message that the page could not be loaded

#### Scenario: Slow or large response

- **WHEN** a page does not respond within the time limit or exceeds the size limit
- **THEN** the request is aborted and the user is told that the page could not be loaded

### Requirement: Limit import frequency

The system SHALL limit how many imports a user can start within a time window.
Requests beyond the limit SHALL be rejected without contacting any page.

#### Scenario: Limit exceeded

- **WHEN** a user exceeds the import limit
- **THEN** the import is rejected with a message to try again later
- **AND** no page is requested

### Requirement: Report import failures

The system SHALL report failed imports inline at the import field with a
message that distinguishes invalid links, unavailable shared recipes,
unreachable or refusing pages, unsupported pages, and exceeded limits. The
entered link SHALL be kept for a retry.

#### Scenario: Page refuses the request

- **WHEN** a page cannot be reached or answers with an error status
- **THEN** the user is told that the page could not be loaded
- **AND** the entered link remains in the field for a retry

#### Scenario: Unexpected failure

- **WHEN** an import fails for an unexpected reason
- **THEN** the user sees a general error message and can retry
- **AND** no false success is shown

### Requirement: Protect imports

The import interface SHALL require a signed-in user with a verified email
address. Import responses SHALL NOT be stored in browser or intermediary
caches, and share tokens and imported links SHALL NOT be written to logs.

#### Scenario: Unauthenticated import

- **WHEN** an unauthenticated visitor calls the import interface
- **THEN** the request is rejected and no page is requested

#### Scenario: Import response

- **WHEN** an import response is returned
- **THEN** browsers and intermediary caches are instructed not to store it

#### Scenario: Failure logging

- **WHEN** an import fails
- **THEN** logs contain the kind of failure but not the link or a share token

### Requirement: Prevent imports during synchronization failures

The system SHALL prevent starting an import while recipe synchronization has
failed, at both the import controls and the import entry points, until
synchronization recovers.

#### Scenario: Synchronization failed

- **WHEN** recipe synchronization has failed
- **THEN** the import action is unavailable and the reason is shown

#### Scenario: Synchronization recovers

- **WHEN** synchronization recovers
- **THEN** the import action becomes available again
