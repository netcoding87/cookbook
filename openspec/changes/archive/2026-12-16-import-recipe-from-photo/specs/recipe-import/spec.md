# Spec Delta

## ADDED Requirements

### Requirement: Start a photo import

When photo recognition is configured, the system SHALL offer a photo import
next to the link import above the form for a new recipe. It SHALL open a
dialog to take one photo with the device camera or choose one existing photo.
The dialog SHALL state that the photo is sent to a recognition service. The
photo import SHALL NOT be offered when editing a recipe or when recognition is
not configured.

#### Scenario: Open the photo import

- **WHEN** a signed-in user opens the page for creating a new recipe and photo recognition is configured
- **THEN** a discreet entry "aus Foto importieren" appears next to the link import entry above the form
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

### Requirement: Recognize a recipe from a photo

The system SHALL recognize the recipe shown in the photo and map it onto the
recipe fields with the same rules as structured link imports. When the photo
shows several recipes, the most complete one SHALL be imported. Text SHALL be
kept in the language of the photo. The source and the image SHALL remain empty.

#### Scenario: Photo of a recipe

- **WHEN** a user imports a readable photo of a printed or handwritten recipe
- **THEN** the draft contains the recipe name and, where shown, subtitle,
  servings, preparation, cooking and rest times, ingredients, and preparation
  steps in their original order
- **AND** the source field and the recipe image are empty

#### Scenario: Ingredients and durations from a photo

- **WHEN** the recognized recipe contains ingredients and durations
- **THEN** ingredients are split into amount, unit, and name like imported ingredient text
- **AND** durations are shown as readable German durations like link imports

#### Scenario: Several recipes on one photo

- **WHEN** the photo shows more than one recipe
- **THEN** the draft contains only the most complete recipe

#### Scenario: Unmappable fields

- **WHEN** a recipe is recognized from a photo
- **THEN** category, difficulty, rating, and tags remain empty for the user to complete

#### Scenario: Photo without a recipe

- **WHEN** the photo shows no recognizable recipe or is unreadable
- **THEN** the user is told that no recipe was recognized on the photo
- **AND** the form content remains unchanged

### Requirement: Treat photo text as recipe content

The system SHALL treat all text in a photo as recipe content only. Instructions
written in the photo SHALL NOT change how the photo is processed, and the
recognized result SHALL be validated and sanitized like other imports before
it fills the form.

#### Scenario: Photo contains instructions

- **WHEN** a photo contains text that asks to ignore the recipe or to produce other content
- **THEN** the result contains at most recipe fields of the recipe model
- **AND** preparation steps are sanitized like manually entered preparation

#### Scenario: Invalid recognition result

- **WHEN** the recognition service returns a result that does not match the expected recipe structure
- **THEN** the import fails with a message that no recipe was recognized
- **AND** the form content remains unchanged

### Requirement: Handle photos privately

The system SHALL use the photo only to recognize the recipe. It SHALL NOT
store the photo, use it as the recipe image, or write it or the recognized
text to logs. Before the photo leaves the server it SHALL be reduced in size
and stripped of metadata such as location data.

#### Scenario: Photo is not kept

- **WHEN** a photo import completes or fails
- **THEN** the photo is not saved as a recipe image or anywhere else

#### Scenario: Metadata removed

- **WHEN** a photo with embedded metadata such as GPS location is imported
- **THEN** the image sent to the recognition service contains no such metadata

#### Scenario: Photo import logging

- **WHEN** a photo import fails
- **THEN** logs contain the kind of failure but not the photo or recognized text

#### Scenario: Diagnose an unavailable recognition service

- **WHEN** the recognition service cannot be reached, times out, rejects the request, or answers in an unexpected format
- **THEN** the server log names the cause, such as the HTTP status with a shortened error message of the service, a timeout, or the kind of network error
- **AND** the log contains neither the photo, recognized text, nor the API key
- **AND** the user still sees only the general message that the recognition is unavailable

### Requirement: Limit photo import frequency

The system SHALL limit photo imports per user within a time window and for all
users together per day, separately from the link import limit. Requests beyond
a limit SHALL be rejected without contacting the recognition service.

#### Scenario: Per-user limit exceeded

- **WHEN** a user exceeds the photo import limit for the time window
- **THEN** the import is rejected with a message to try again later
- **AND** the recognition service is not contacted

#### Scenario: Daily limit exceeded

- **WHEN** the configured daily limit for all photo imports is reached
- **THEN** further photo imports are rejected with a message to try again later
- **AND** the recognition service is not contacted

#### Scenario: Link imports unaffected

- **WHEN** a user has reached the photo import limit
- **THEN** the user can still import links within the link import limit

### Requirement: Report photo import failures

The system SHALL report failed photo imports inline in the photo dialog with a
message that distinguishes unsupported or too large photos, photos without a
recognized recipe, an unavailable recognition service, and exceeded limits.
The dialog SHALL stay open so that the user can try another photo.

#### Scenario: Unsupported photo

- **WHEN** the selected file is not a supported image or exceeds the size limit
- **THEN** the user is told that the photo cannot be used
- **AND** the recognition service is not contacted

#### Scenario: Recognition service unavailable

- **WHEN** the recognition service cannot be reached, times out, or answers with an error
- **THEN** the user is told that the recognition is currently unavailable and can retry

#### Scenario: Unexpected failure

- **WHEN** a photo import fails for an unexpected reason
- **THEN** the user sees a general error message and can retry
- **AND** no false success is shown

## MODIFIED Requirements

### Requirement: Review an imported recipe before saving

A successful import SHALL fill the recipe form for a new recipe with the
imported data, replacing its whole content including the image. The system
SHALL NOT save anything until the user saves the form. The prefilled form
SHALL count as unsaved changes. The import entries SHALL stay available so
that the user can import another link or photo.

#### Scenario: Successful import

- **WHEN** an import succeeds
- **THEN** the recipe form for the new recipe shows the imported values
- **AND** no recipe has been saved yet
- **AND** the import dialog closes and the import entries remain available above the form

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

#### Scenario: Photo import replaces the image

- **WHEN** a photo import replaces a form that had a recipe image
- **THEN** the form has no recipe image afterwards
