## MODIFIED Requirements

### Requirement: Start a link import

The system SHALL offer the link import on the page for creating a new recipe,
above the recipe form, as a small labelled action below the question "Rezept
schon vorhanden?" that opens a dialog for the link. The import actions SHALL
stay start-aligned at their natural width on all display sizes. The system
SHALL NOT offer the import when editing an existing recipe. The system SHALL
accept only absolute `http` or `https` links and SHALL reject other input
before contacting any page.

#### Scenario: Create action remains unchanged

- **WHEN** a signed-in user selects "Rezept anlegen" in the recipe overview
- **THEN** an empty recipe creation form opens as before
- **AND** the overview offers no separate import action

#### Scenario: Open the import on the creation page

- **WHEN** a signed-in user opens the page for creating a new recipe
- **THEN** the question "Rezept schon vorhanden?" appears on its own line above the recipe form
- **AND** below it an action labelled "Aus Link" with the accessible name "Aus Link importieren" appears
- **WHEN** the user selects it
- **THEN** a dialog with a field for the link and an action to start the import opens without leaving the page

#### Scenario: Import actions on a narrow display

- **WHEN** a signed-in user opens the page for creating a new recipe on a narrow display
- **THEN** the question and the import actions do not wrap mid-phrase
- **AND** the import actions appear start-aligned at their natural width on one line below the question

#### Scenario: Import actions on a wide display

- **WHEN** a signed-in user opens the page for creating a new recipe on a wide display
- **THEN** the question and the import actions are arranged the same way as on a narrow display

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

### Requirement: Start a photo import

When photo recognition is configured, the system SHALL offer a photo import
next to the link import above the form for a new recipe. It SHALL open a
dialog to take one photo with the device camera or choose one existing photo.
The dialog SHALL state that the photo is sent to a recognition service. The
photo import SHALL NOT be offered when editing a recipe or when recognition is
not configured.

#### Scenario: Open the photo import

- **WHEN** a signed-in user opens the page for creating a new recipe and photo recognition is configured
- **THEN** an action labelled "Aus Foto" with the accessible name "Aus Foto importieren" appears next to the link import action
- **WHEN** the user selects it
- **THEN** a dialog opens with an action to take a photo and an action to choose an existing photo
- **AND** the dialog states that the photo is sent to a recognition service and is not saved

#### Scenario: Take a photo

- **WHEN** the user chooses to take a photo on a device with a camera
- **THEN** the device camera opens and the captured photo is imported

#### Scenario: Choose an existing photo

- **WHEN** the user chooses an existing photo
- **THEN** a file or photo library picker for images opens and the selected photo is imported

#### Scenario: Recognition not configured

- **WHEN** photo recognition is not configured
- **THEN** no photo import entry is shown and the link import remains available

#### Scenario: Editing an existing recipe

- **WHEN** a signed-in user edits an existing recipe
- **THEN** no photo import entry is shown

#### Scenario: Cancel the photo dialog

- **WHEN** the user closes the photo dialog or the picker without selecting a photo
- **THEN** no photo is sent and the form remains unchanged

#### Scenario: Photo import in progress

- **WHEN** a photo import is running
- **THEN** the user sees that the recipe is being recognized and cannot start another import
