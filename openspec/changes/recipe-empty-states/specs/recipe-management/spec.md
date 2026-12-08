## ADDED Requirements

### Requirement: Guide users through empty recipe lists

The recipe overview SHALL present distinct illustrated states for an empty
collection and for filters with no matches. Each state SHALL include a prominent
terracotta-accented illustration, a heading, descriptive text, and a contextual
action.

#### Scenario: No saved recipes

- **WHEN** the user's recipes have loaded successfully and the collection is empty
- **THEN** the overview explains that no recipes have been saved
- **AND** its action opens the recipe creation form

#### Scenario: No recipes match the filters

- **WHEN** the user's recipes have loaded successfully, at least one recipe exists, and no recipes match the selected filters
- **THEN** the overview explains that no recipes match the filters
- **AND** its action clears all category, difficulty, rating, and tag filters
- **AND** the recipe list reflects the cleared filters

#### Scenario: Loading or synchronization failure

- **WHEN** recipes are loading or a loading or synchronization error occurs
- **THEN** the overview does not present either empty state as a successful result
