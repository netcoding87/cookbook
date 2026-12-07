## MODIFIED Requirements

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
