## ADDED Requirements

### Requirement: Lay out the import entries

The question "Rezept schon vorhanden?" and the import entries above the form
for a new recipe SHALL stay discreet inline text. On narrow displays the
question SHALL stand on its own line above the import entries; on wide
displays question and entries SHALL share one line. A line break SHALL never
fall within an import entry.

#### Scenario: Import entries on a narrow display

- **WHEN** a signed-in user opens the page for creating a new recipe on a narrow display
- **THEN** the question "Rezept schon vorhanden?" appears on its own line
- **AND** the import entries appear on the line below it

#### Scenario: Import entries on a wide display

- **WHEN** a signed-in user opens the page for creating a new recipe on a wide display
- **THEN** the question and the import entries appear together on one line

#### Scenario: Import entries do not break apart

- **WHEN** the import entries do not fit on one line, for example with enlarged text
- **THEN** a line break falls only between whole entries and never within an entry
