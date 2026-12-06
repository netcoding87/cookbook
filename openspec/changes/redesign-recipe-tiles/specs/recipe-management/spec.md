# Spec Delta

## ADDED Requirements

### Requirement: Present recipe tiles
The system SHALL present recipe metadata and actions in tile view without
field labels, while keeping optional metadata absent when it has no value.

#### Scenario: Show recipe tile metadata
- **WHEN** a recipe with a rating, difficulty, and category is shown in tile view
- **THEN** its rating appears as stars at the bottom-right of its image, not as text
- **AND** its difficulty appears in a subtle badge beside its title
- **AND** easy, medium, and hard badges use green, yellow, and red respectively
- **AND** its title stays on one line and is truncated when it does not fit
- **AND** its category appears close below the title in smaller, lighter-weight text
- **AND** extra space separates the category from the tile actions
- **AND** no field labels are shown for the rating, difficulty, or category

#### Scenario: Omit unset tile metadata
- **WHEN** a recipe with no rating or difficulty is shown in tile view
- **THEN** no rating is shown on its image
- **AND** no difficulty badge is shown beside its title

#### Scenario: Show tile actions
- **WHEN** a recipe is shown in tile view
- **THEN** its edit and delete buttons appear below the tile content
- **AND** the buttons are side by side and each occupies half of the available width

#### Scenario: Keep list view unchanged
- **WHEN** a recipe is shown in list view
- **THEN** its existing list-view presentation remains unchanged
