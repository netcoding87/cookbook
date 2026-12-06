# Spec Delta

## MODIFIED Requirements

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
- **THEN** its existing responsive layout and image placement remain unchanged
- **AND** its edit and delete buttons remain side by side
- **AND** its buttons appear below its metadata with additional separation
- **AND** its metadata follows the list-view presentation requirements

## ADDED Requirements

### Requirement: Present recipe list metadata

The system SHALL show list-view metadata without field labels while preserving
the list's existing layout and image placement.

#### Scenario: Show recipe list metadata

- **WHEN** a recipe with a rating, difficulty, and category is shown in list view
- **THEN** its title and rating appear on the same row, with the rating at the far right
- **AND** its title remains on one line and is truncated with an ellipsis when needed
- **AND** the title-and-rating row may wrap on narrow screens without wrapping the title
- **AND** its category and difficulty appear on the same row below the title
- **AND** its difficulty badge appears at the far right of the category row
- **AND** the category-and-difficulty row may wrap on narrow screens
- **AND** its category appears in smaller, lighter-weight text without a field label
- **AND** its rating appears as five stars, not numeric text, with an accessible rating label
- **AND** its difficulty appears in a subtle badge without a field label
- **AND** easy, medium, and hard badges use green, yellow, and red respectively
- **AND** its edit and delete buttons appear side by side below the metadata with additional separation

#### Scenario: Omit unset list metadata

- **WHEN** a recipe with no rating or difficulty is shown in list view
- **THEN** no rating stars or difficulty badge are shown
- **AND** its category remains visible, or "Keine Kategorie" is shown when unset
