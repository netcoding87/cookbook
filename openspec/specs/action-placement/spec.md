# action-placement Specification

## Purpose

Place buttons consistently across the application so users find closing and
primary actions in the same position, order, and width on wide and narrow
displays.

## Requirements

### Requirement: Place closing actions at the end on wide displays

The final action or action group of a form, page section, dialog, or drawer
is a closing action, whether it submits, confirms, or opens a follow-up
dialog. On wide displays, closing actions SHALL be right-aligned in one row,
with secondary actions before the primary action and the primary action
rightmost.

#### Scenario: Save a recipe on a wide display

- **WHEN** a user views the recipe form on a wide display
- **THEN** "Abbrechen" and "Rezept speichern" appear right-aligned at the end of the form
- **AND** "Rezept speichern" is the rightmost button

#### Scenario: Confirm a deletion dialog on a wide display

- **WHEN** a recipe or account deletion confirmation dialog is open on a wide display
- **THEN** the cancel action and the destructive confirmation appear right-aligned in one row
- **AND** the destructive confirmation is the rightmost button

#### Scenario: Single closing action of a section on a wide display

- **WHEN** a user views the password change form or the account deletion section on a wide display
- **THEN** "Passwort ändern" and "Konto löschen" each appear right-aligned at the end of their section at their natural width

### Requirement: Stack closing actions at full width on narrow displays

On narrow displays, closing actions SHALL span the full available width and
stack vertically, with the primary action on top and secondary actions below
it.

#### Scenario: Save a recipe on a narrow display

- **WHEN** a user views the recipe form on a narrow display
- **THEN** "Rezept speichern" spans the full width above a full-width "Abbrechen"

#### Scenario: Confirm a deletion dialog on a narrow display

- **WHEN** a recipe or account deletion confirmation dialog is open on a narrow display
- **THEN** the destructive confirmation spans the full width above a full-width cancel action

#### Scenario: Single closing actions on the settings page on a narrow display

- **WHEN** a user views the settings page on a narrow display
- **THEN** "Passwort ändern" and "Konto löschen" each span the full width of their section

#### Scenario: Apply filters on a narrow display

- **WHEN** the filter drawer is open on a narrow display
- **THEN** "Filter anwenden" spans the full width above a full-width "Abbrechen"
- **AND** both remain visible at the bottom while the filter content scrolls

### Requirement: Keep contextual actions at their natural width

Actions placed within content that act on one element, such as changing or
removing an image, removing the avatar, reloading a saved recipe version
after a conflict, retrying inside an alert, or expanding further content,
are contextual actions. They SHALL be start-aligned at their natural width
on all display sizes.

#### Scenario: Change or remove the recipe image

- **WHEN** a user views the image field of the recipe form on any display size
- **THEN** the actions to change and remove the image appear start-aligned at their natural width

#### Scenario: Remove the avatar

- **WHEN** a user with an avatar views the profile section on a narrow display
- **THEN** "Avatar entfernen" appears start-aligned at its natural width rather than spanning the full width

#### Scenario: Reload after a conflicting edit

- **WHEN** saving a recipe is rejected because of a conflicting edit
- **THEN** "Gespeicherte Version neu laden" appears start-aligned at its natural width above the closing actions

### Requirement: Place an auxiliary dialog action apart from the closing actions

A dialog MAY offer one auxiliary action that changes the dialog's content
instead of closing it, such as choosing another avatar image. On wide
displays it SHALL appear at the start of the footer, separated from the
right-aligned closing actions; on narrow displays it SHALL span the full
width above the stacked closing actions.

#### Scenario: Choose another avatar image

- **WHEN** a user has selected an image in the avatar editor
- **THEN** on wide displays "Anderes Bild auswählen" appears at the start of the footer and "Abbrechen" and "Avatar speichern" appear right-aligned
- **AND** on narrow displays "Anderes Bild auswählen", "Avatar speichern", and "Abbrechen" span the full width in that order from top to bottom

### Requirement: Use full-width closing actions on authentication cards

Authentication pages present their forms in a narrow card. Their closing
actions SHALL use the stacked full-width layout on all display sizes, with
the primary action on top.

#### Scenario: Sign in

- **WHEN** a user views the sign-in form on any display size
- **THEN** "Anmelden" spans the full width of the card

#### Scenario: Await email verification

- **WHEN** a user sees the email verification notice after signing up
- **THEN** the primary "Zur Anmeldung" action spans the full width above a full-width "Bestätigungslink erneut senden"

### Requirement: Keep established placement exceptions

Error state actions SHALL remain centered below the error message, stacking
on narrow displays with the primary action on top. The action to add a
shared recipe to one's own recipes SHALL remain centered below the shared
recipe on all display sizes. The recipe reading view SHALL keep its back
action and recipe action split menu button layout as specified for recipe
management.

#### Scenario: Retry from an error state

- **WHEN** a page or section error state offers a retry and a navigation action
- **THEN** both actions are centered below the message on wide displays
- **AND** on narrow displays they stack with the retry action on top

#### Scenario: Add a shared recipe to one's own recipes

- **WHEN** a signed-in user views a shared recipe on any display size
- **THEN** "Zu meinen Rezepten hinzufügen" appears centered below the recipe at its natural width

#### Scenario: Recipe reading view actions

- **WHEN** a user views a recipe in the reading view
- **THEN** the back action and the split menu button follow the recipe management layout rather than the closing-action layout

### Requirement: Center the account deletion confirmation action

The sign-in action of the account deletion confirmation SHALL be centered
below the confirmation text at its natural width on all display sizes, like
the actions of error states, instead of following the closing-action layout.

#### Scenario: Leave the account deletion confirmation

- **WHEN** a user sees the account deletion confirmation on any display size
- **THEN** "Zur Anmeldung" appears centered below the confirmation text at its natural width
