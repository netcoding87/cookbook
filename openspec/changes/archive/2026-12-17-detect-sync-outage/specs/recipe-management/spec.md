# Spec Delta

## MODIFIED Requirements

### Requirement: Read synchronized recipes during synchronization failures

When recipe synchronization fails, the system SHALL allow read-only access to
recipes previously synchronized in the current verified session and SHALL
explain that they may be out of date. It SHALL NOT display private recipe
content when the current session cannot be verified. Synchronization SHALL be
treated as failing when the synchronization service cannot be reached or
answers with a server error, not only when it rejects the request.

#### Scenario: Previously synchronized recipes remain available

- **WHEN** synchronization fails after recipes have been synchronized in the current verified session
- **THEN** the recipe overview continues to show those recipes with a visible synchronization warning
- **AND** the user can open their already synchronized recipe details without requiring a successful fresh recipe request
- **AND** the details are identified as potentially out of date

#### Scenario: Synchronization service becomes unreachable

- **WHEN** the synchronization service stops answering or answers with a server error after recipes have been synchronized in the current verified session
- **THEN** the synchronization warning appears without requiring a page reload
- **AND** the previously synchronized recipes remain readable
- **AND** recipe and sharing changes become unavailable

#### Scenario: The application cancels synchronization itself

- **WHEN** the application cancels a synchronization request, for example when the session ends
- **THEN** this is not reported as a synchronization failure

#### Scenario: Synchronization fails before recipes are available

- **WHEN** synchronization fails before any recipe data has been successfully synchronized for the current session
- **THEN** the overview shows an error rather than a successful empty state
- **AND** it does not display data from another session

#### Scenario: Session verification fails

- **WHEN** the current session cannot be verified, including when the browser reports it is offline
- **THEN** private recipe content remains hidden until verification succeeds
- **AND** any in-memory draft belonging to that unchanged session is preserved

#### Scenario: Synchronization recovers

- **WHEN** synchronization catches up again for the current verified session
- **THEN** the synchronization warning clears and current recipe data is shown
- **AND** normal recipe actions become available again

### Requirement: Prevent recipe changes during synchronization failures

The application SHALL prevent new recipe creation, editing, deletion, and
sharing changes during a synchronization failure. A recipe form already open
SHALL retain its draft and allow local editing, but SHALL NOT submit changes
until synchronization has recovered.

#### Scenario: User attempts a change during a synchronization failure

- **WHEN** synchronization is failing for the current session
- **THEN** creation, opening a new editing session, deletion, and changing sharing state are unavailable
- **AND** direct navigation or form submission cannot bypass these restrictions

#### Scenario: Synchronization fails while editing

- **WHEN** synchronization fails while a recipe form is already open
- **THEN** the user's current draft remains available for local editing
- **AND** saving is unavailable until synchronization recovers
- **AND** no automatic save occurs when synchronization recovers

#### Scenario: A draft is saved after recovery

- **WHEN** the user saves an existing draft after synchronization recovers
- **THEN** the normal revision conflict checks still apply
- **AND** a conflict preserves the unsaved draft

#### Scenario: A previously submitted change is still pending

- **WHEN** synchronization fails after a recipe or sharing change was submitted
- **THEN** the application does not start another blocked change or report an unconfirmed success
- **AND** the outcome of the submitted change is reported according to its actual result

#### Scenario: A submitted change is stored but not yet synchronized

- **WHEN** the server confirmed a submitted recipe save or deletion but synchronization does not deliver that change in time
- **THEN** the application reports that the change was stored and will appear once synchronization works again
- **AND** it does not show an internal technical error message
- **AND** the change is not offered for resubmission
- **AND** the recipe list shows the stored change after synchronization recovers
