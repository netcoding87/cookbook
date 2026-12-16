# Spec Delta

## ADDED Requirements

### Requirement: Cancel a running import

The system SHALL let the user cancel a running link or photo import by closing
its dialog. A cancelled import SHALL leave the form unchanged, SHALL show no
error, and SHALL ignore any response that arrives afterwards. Leaving the page
for a new recipe SHALL cancel a running import the same way. A cancelled photo
import SHALL still count against the photo import limits.

#### Scenario: Cancel a running link import

- **WHEN** a link import is running and the user selects cancel, presses Escape, or clicks outside the dialog
- **THEN** the dialog closes and the import is cancelled
- **AND** the form remains unchanged and no error is shown

#### Scenario: Cancel a running photo import

- **WHEN** a photo import is running and the user selects cancel, presses Escape, or clicks outside the dialog
- **THEN** the dialog closes and the import is cancelled
- **AND** the form remains unchanged and no error is shown

#### Scenario: Late response after cancelling

- **WHEN** the response of a cancelled import still arrives
- **THEN** it is ignored and the form remains unchanged

#### Scenario: Import again after cancelling

- **WHEN** the user opens a dialog again after cancelling an import
- **THEN** the dialog shows no error and a new import can be started

#### Scenario: Leave the page during an import

- **WHEN** the user leaves the page for a new recipe while an import is running
- **THEN** the import is cancelled and no draft is stored

#### Scenario: Recognition stops after cancelling

- **WHEN** the user cancels a running photo import
- **THEN** the server stops waiting for the recognition service as soon as it notices the cancelled request

#### Scenario: Cancelled photo imports count against limits

- **WHEN** the user cancels a running photo import
- **THEN** the import still counts against the per-user and daily photo import limits
