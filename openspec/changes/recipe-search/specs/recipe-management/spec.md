## ADDED Requirements

### Requirement: Search recipes in the overview

The recipe overview SHALL provide a search field that narrows the displayed
recipes to those matching every entered word. A word SHALL match when it occurs
in a recipe's title, subtitle, tags, or ingredient names, ignoring letter case
and diacritics. The search SHALL combine with the applied filters and sort
order and SHALL be kept in the overview URL.

#### Scenario: Search field placement

- **WHEN** a signed-in user views the overview controls
- **THEN** a search field labeled "Rezepte durchsuchen" is shown in the overview toolbar together with the sort and filter controls
- **AND** on narrow displays the search field is shown in its own row above the sort and filter controls

#### Scenario: Search while typing

- **WHEN** a user enters text into the search field
- **THEN** the displayed recipes are narrowed without a separate confirmation step

#### Scenario: Several words

- **WHEN** a user searches for several words separated by whitespace
- **THEN** only recipes in which every word occurs are displayed
- **AND** the words may occur in different fields of the recipe and in any order

#### Scenario: Searched fields

- **WHEN** a word occurs in a recipe's title, subtitle, a tag, or an ingredient name as a part of a word
- **THEN** the recipe matches that word
- **WHEN** a word occurs only in the recipe's preparation, source, ingredient amounts, or units
- **THEN** the recipe does not match that word

#### Scenario: Case and diacritics

- **WHEN** a user searches for "kase" or "KÄSE"
- **THEN** recipes containing "Käse" in a searched field match

#### Scenario: Blank search

- **WHEN** the search field is empty or contains only whitespace
- **THEN** no search restriction is applied
- **AND** the overview URL contains no search parameter

#### Scenario: Clear the search

- **WHEN** a search term is entered
- **THEN** a clear action is shown in the search field
- **WHEN** the user clears the search
- **THEN** the search restriction is removed and the applied filters and sort order are kept

#### Scenario: Combine search with filters and sorting

- **WHEN** a search term and filters are applied
- **THEN** only recipes matching both the search and every active filter group are displayed in the selected sort order
- **AND** the filter control's count of applied selections does not include the search

#### Scenario: Search in the URL

- **WHEN** a user enters or changes a search term
- **THEN** the overview URL contains the trimmed search term
- **AND** typing replaces the current browser history entry instead of adding one per change
- **WHEN** a signed-in user opens, reloads, or duplicates an overview URL with a search term
- **THEN** the search field shows that term and the recipes are narrowed accordingly
- **AND** returning to the overview as described in "Keep overview selections in the URL" restores the search term

#### Scenario: Search during synchronization failures

- **WHEN** synchronization fails and previously synchronized recipes are shown with a stale warning
- **THEN** the user can still search those recipes

#### Scenario: Long search terms

- **WHEN** a search term from the URL or input exceeds 100 characters
- **THEN** only its first 100 characters are used
- **AND** the overview loads without an error

## MODIFIED Requirements

### Requirement: Guide users through empty recipe lists

The recipe overview SHALL present distinct illustrated states for an empty
collection and for filters or searches with no matches. Each state SHALL include a prominent
terracotta-accented illustration, a heading, descriptive text, and a contextual
action.

#### Scenario: No saved recipes

- **WHEN** the user's recipes have loaded successfully and the collection is empty
- **THEN** the overview explains that no recipes have been saved
- **AND** its action opens the recipe creation form

#### Scenario: No recipes match the filters

- **WHEN** the user's recipes have loaded successfully, at least one recipe exists, and no recipes match the selected filters and search
- **THEN** the overview explains that no recipes match the search or filters
- **AND** its action clears the search and all category, difficulty, rating, and tag filters
- **AND** the recipe list reflects the cleared search and filters

#### Scenario: Loading or synchronization failure

- **WHEN** recipes are loading or a loading or synchronization error occurs
- **THEN** the overview does not present either empty state as a successful result
