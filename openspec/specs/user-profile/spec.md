# user-profile Specification

## Purpose

Let signed-in users manage a persistent avatar and display an appropriate
fallback when no custom avatar is available.

## Requirements

### Requirement: Display account email

The settings profile section SHALL display the signed-in user's email address
in a disabled field above the avatar controls.

#### Scenario: View account email

- **WHEN** a signed-in user opens settings
- **THEN** their email address appears in a disabled field above the avatar controls

### Requirement: Upload and crop a custom avatar

The system SHALL let a signed-in user select a JPEG, PNG, or WebP image up to
10 MB, choose its crop interactively with zoom and rotation, preview it, and
save it as their avatar. The image selection SHALL support a file picker and
drag-and-drop.
The image selection and crop controls SHALL appear in a dialog opened from the
avatar section and SHALL be usable with a keyboard and on touch devices.

#### Scenario: Save a cropped avatar

- **WHEN** a signed-in user selects a supported image, chooses a crop, and saves it
- **THEN** the selected crop is shown as their avatar and remains available after reload and sign-in on another device

#### Scenario: Unsupported or oversized image

- **WHEN** a user selects an unsupported image or a file larger than 10 MB
- **THEN** the system explains the error and leaves the existing avatar unchanged

#### Scenario: Cancel editing

- **WHEN** a user cancels avatar editing before saving
- **THEN** the existing avatar remains unchanged

#### Scenario: Saving fails

- **WHEN** the avatar cannot be saved
- **THEN** the system reports the failure and does not report a successful change

### Requirement: Persist only the cropped avatar

The system SHALL persist the selected crop in PostgreSQL and SHALL NOT retain
the original upload. A user SHALL be able to replace their custom avatar from
the editor dialog and remove it directly from the profile section.

#### Scenario: Replace an avatar

- **WHEN** a user successfully saves a new avatar crop
- **THEN** the new crop replaces the previous custom avatar

#### Scenario: Remove an avatar

- **WHEN** a user removes their custom avatar
- **THEN** the custom crop is deleted and the applicable fallback is displayed

#### Scenario: Delete an account

- **WHEN** account deletion is completed
- **THEN** the user's saved avatar is permanently deleted with the account

### Requirement: Display an avatar fallback

The system SHALL display the custom avatar when available; otherwise it SHALL
use an existing provider image, falling back to the first character of the
account email address when no usable image is available. Provider image URLs
SHALL be loaded directly by the browser.

#### Scenario: Provider image without a custom avatar

- **WHEN** a user has no custom avatar but has a usable provider image
- **THEN** the provider image is displayed

#### Scenario: Remove a custom avatar with a provider image

- **WHEN** a user removes their custom avatar and has a provider image
- **THEN** the provider image is displayed again

#### Scenario: No usable image

- **WHEN** no custom or usable provider image is available
- **THEN** the avatar displays the first character of the account email address
- **AND** the avatar does not display the full email address

#### Scenario: Avatar fallback is consistent

- **WHEN** a user without a usable image views the header and profile settings
- **THEN** both avatars use the first character of the same account email address

### Requirement: Restrict custom avatar access

The system SHALL require a verified signed-in session for custom avatar
operations and SHALL restrict reading and modifying custom avatar data to its
owner.

#### Scenario: Attempt to access another user's custom avatar

- **WHEN** a user attempts to read, replace, or remove another user's custom avatar
- **THEN** the request is denied without disclosing or changing that avatar

#### Scenario: Unauthenticated avatar request

- **WHEN** an unauthenticated or unverified user requests a custom avatar operation
- **THEN** the request is denied
