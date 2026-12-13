# recipe-sharing Specification

## Purpose

Let recipe owners share individual recipes by link and prepare readable cooking
copies for printing or saving as PDF.

## Requirements

### Requirement: Control sharing of an owned recipe

The system SHALL allow an owner to enable and disable link sharing from the
recipe reading view and copy its share link. Sharing SHALL be disabled by
default and only the owner SHALL be able to change its state.

#### Scenario: Enable sharing

- **WHEN** an owner enables sharing for a recipe
- **THEN** the recipe becomes accessible through its share link
- **AND** the owner can copy that link
- **AND** a horizontal separator distinguishes sharing controls from recipe content

#### Scenario: Copy the share link

- **WHEN** the owner uses the copy button integrated into the link field
- **THEN** the link is copied and a temporary success toast appears fully within
  the viewport, with its message visible
- **WHEN** copying fails
- **THEN** the owner sees an error and no success toast

#### Scenario: Disable and re-enable sharing

- **WHEN** an owner disables sharing
- **THEN** subsequent requests through the link cannot access the recipe or its image
- **WHEN** the owner re-enables sharing
- **THEN** a new link provides access to the recipe and its image
- **AND** the previous link remains unavailable

#### Scenario: Enable sharing that is already enabled

- **WHEN** an owner repeats an enable request while sharing is enabled
- **THEN** the existing link remains valid and is returned

#### Scenario: Unauthorized sharing change

- **WHEN** another user or an unauthenticated visitor attempts to change sharing
- **THEN** the sharing state remains unchanged

#### Scenario: Sharing change fails

- **WHEN** a sharing change cannot be saved
- **THEN** the owner sees an error and is not shown a false success state

### Requirement: Read a shared recipe by link

The system SHALL provide a read-only recipe view to anyone with an enabled
share link, without requiring an account. Share links SHALL be difficult to
guess, and shared recipes SHALL NOT be publicly listed for discovery.

#### Scenario: Open a shared recipe

- **WHEN** a visitor opens an enabled share link
- **THEN** the page shows all saved recipe details and the image when present
- **AND** it uses the application's layout with a theme selector that defaults
  to the system preference when no preference has been saved
- **AND** the recipe name is the main heading, without a separate "Rezepte" heading
- **AND** it shows no account menu, primary navigation, print, edit, delete, or sharing controls
- **AND** it does not disclose account information or other recipes

#### Scenario: Open after editing

- **WHEN** the owner edits a shared recipe and a visitor opens or reloads its link
- **THEN** the visitor sees the latest saved version
- **AND** an already open page is not required to update automatically

#### Scenario: Unavailable shared recipe

- **WHEN** a visitor opens an invalid, disabled, or deleted share link
- **THEN** no recipe or image is disclosed and an unavailable page is shown

#### Scenario: Deleted account

- **WHEN** the owner deletes their account
- **THEN** their shared recipe links no longer provide access

### Requirement: Protect shared recipe access

The system SHALL avoid storing shared recipe and image responses in browser or
intermediary caches and SHALL prevent shared image metadata from being exposed.
Private recipe APIs and synchronization SHALL remain authenticated and scoped
to the signed-in owner.

#### Scenario: Public image

- **WHEN** a visitor requests an image through an enabled share link
- **THEN** the image is served without its original metadata
- **AND** the stored original remains unchanged

#### Scenario: Shared responses

- **WHEN** a shared recipe or image response is returned
- **THEN** browsers and intermediary caches are instructed not to store it

#### Scenario: Private interfaces

- **WHEN** a visitor uses a share link
- **THEN** the link does not grant access to private recipe APIs or synchronization

### Requirement: Print a recipe

The system SHALL let the owner open the browser print dialog for a
cooking-oriented view, which can also be saved as PDF using the browser.

#### Scenario: Print cooking details

- **WHEN** an owner prints a recipe
- **THEN** the output includes the title and any saved subtitle, tags, rating,
  difficulty, image, servings, preparation time, cooking time, rest time,
  ingredients, preparation, and source
- **AND** the image is left-aligned with vertical spacing, the rating and difficulty
  are close to it, and styling reflects the reading view
- **AND** it omits category, navigation, and actions

#### Scenario: Save as PDF

- **WHEN** the browser offers a PDF destination in its print dialog
- **THEN** the owner can save the same cooking-oriented output as a PDF

### Requirement: Explain unavailable shared recipes

The shared-recipe page SHALL present an illustrated unavailable state when a
share link is invalid, disabled, or deleted. The state SHALL contain a prominent
terracotta-accented illustration, a heading, and descriptive text, without a
call-to-action button.

#### Scenario: Unavailable share link

- **WHEN** a visitor opens an invalid, disabled, or deleted share link
- **THEN** the page explains that the shared recipe is unavailable
- **AND** no recipe content, recipe image, or call-to-action button is shown

#### Scenario: Shared recipe loading failure

- **WHEN** loading a shared recipe fails for a reason other than an unavailable link
- **THEN** the failure is reported rather than shown as an unavailable link

### Requirement: Offer an account entry point below shared recipes

The shared-recipe page SHALL offer visitors a discreet way to reach account registration or sign-in below successfully loaded recipe content, separated from it by a horizontal divider matching the signed-in recipe-sharing section.

#### Scenario: Read an available shared recipe

- **WHEN** a visitor without a verified session opens an enabled share link
- **THEN** a subtle account prompt appears below the recipe content
- **AND** a horizontal divider matching the signed-in recipe-sharing section separates the prompt from the recipe content
- **AND** its link leads to the application entry point where the visitor can sign in or switch to registration
- **AND** after successful authentication the visitor arrives at the application home page

#### Scenario: Read an available shared recipe while signed in

- **WHEN** a visitor with a verified session opens an enabled share link
- **THEN** the action to add the recipe to their own recipes appears below the recipe content in place of the account prompt
- **AND** the same horizontal divider separates it from the recipe content

#### Scenario: Shared recipe is unavailable or fails to load

- **WHEN** a visitor opens an unavailable share link or recipe loading fails
- **THEN** neither the account prompt nor its horizontal divider is shown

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

### Requirement: Add a shared recipe to one's own recipes

The shared-recipe page SHALL offer signed-in visitors an action that opens the
page for creating a new recipe, which imports the shared recipe automatically
through the recipe import as an unsaved draft. The page SHALL NOT disclose account information.

#### Scenario: Add a shared recipe

- **WHEN** a signed-in visitor chooses to add a shared recipe to their recipes
- **THEN** the recipe form for a new recipe opens with the shared recipe's content
- **AND** nothing is saved until the visitor saves the form

#### Scenario: Keep the token out of addresses

- **WHEN** the visitor adds a shared recipe
- **THEN** the share token does not appear in the address of the opened recipe form

#### Scenario: Shared recipe becomes unavailable

- **WHEN** the share is disabled or the recipe is deleted before the import completes
- **THEN** the visitor is told on the creation page that the shared recipe is unavailable
- **AND** the recipe form stays empty and the visitor can retry or enter a link

#### Scenario: Signed-out visitor

- **WHEN** a visitor without a verified session opens an enabled share link
- **THEN** no add action is shown and no account information is requested or disclosed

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
