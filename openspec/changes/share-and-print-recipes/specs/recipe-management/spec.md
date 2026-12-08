## MODIFIED Requirements

### Requirement: Manage a recipe image

The system SHALL allow an optional recipe image to be uploaded, replaced, and
removed. It SHALL accept JPEG, PNG, GIF, and WebP uploads of at most 10 MiB and
store the selected file unchanged, including its original format and metadata.

#### Scenario: Change or remove the selected image

- **WHEN** a recipe image is selected or already saved
- **THEN** the form shows its preview instead of the upload area
- **AND** provides separate actions to change or remove the image

#### Scenario: Choose or drop an image

- **WHEN** a user adds or replaces a recipe image
- **THEN** the form allows selecting a supported image or dropping it onto the upload area

#### Scenario: Upload an image

- **WHEN** a user saves a valid image with a recipe
- **THEN** the image is saved with the recipe without altering its bytes

#### Scenario: Replace or remove an image

- **WHEN** the owner replaces or removes a recipe image and saves
- **THEN** reopening the recipe shows the replacement or no image, respectively

#### Scenario: Invalid image

- **WHEN** an image is larger than 10 MiB, corrupt, or not a supported format
- **THEN** saving is rejected with a visible error
- **AND** the previously saved recipe and image remain unchanged

#### Scenario: Private image access

- **WHEN** a user requests an image belonging to another user through the private image interface
- **THEN** the image is not disclosed
- **AND** authenticated image responses are not stored in browser or intermediary caches

#### Scenario: Shared image access

- **WHEN** a visitor requests the image of an explicitly shared recipe through its enabled share link
- **THEN** the public sharing interface serves the image without original metadata

### Requirement: Edit owned recipes safely

The system SHALL allow users to edit only their own recipes and SHALL validate
all submitted data on the server. Saving a recipe and its image changes SHALL
be atomic; failures SHALL be reported without falsely reporting success.

#### Scenario: Edit another user's recipe

- **WHEN** a user attempts to read or edit a recipe owned by another user through the private recipe interface
- **THEN** the recipe is neither disclosed nor modified

#### Scenario: Read a shared recipe

- **WHEN** a visitor uses an enabled share link for another user's recipe
- **THEN** the recipe is available read-only through the public sharing interface
- **AND** the visitor cannot modify it

#### Scenario: Save failure

- **WHEN** any part of saving the recipe or its image fails
- **THEN** no part of the attempted update is persisted
- **AND** the user sees an error and retains the unsaved form data

#### Scenario: Switch sessions during editing

- **WHEN** the authenticated session changes while a recipe form is open
- **THEN** the previous user's recipe data and pending responses cannot populate or modify the new session
