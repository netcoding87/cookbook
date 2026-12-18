# action-feedback Specification

## Purpose

Defines how the application acknowledges successful user actions, so that
confirmations are consistent, accessible and unobtrusive, and stay distinct
from inline error and page state texts.

## Requirements

### Requirement: Acknowledge successful actions with a temporary toast

The application SHALL acknowledge a successfully completed user-initiated
request with a temporary success toast instead of inline status text. The
toast SHALL disappear on its own, SHALL be dismissible, and SHALL appear fully
within the viewport with its message visible.

#### Scenario: Recipe saved

- **WHEN** a user successfully creates or edits a recipe
- **THEN** a success toast confirms that the recipe was saved
- **AND** no inline confirmation text is shown on the page

#### Scenario: Recipe deleted

- **WHEN** a user successfully deletes a recipe
- **THEN** a success toast confirms that the recipe was deleted
- **AND** no inline confirmation text is shown on the page

#### Scenario: Avatar saved or removed

- **WHEN** a user successfully saves a new avatar crop or removes their custom avatar
- **THEN** a success toast confirms the change
- **AND** no inline confirmation text is shown in the avatar section

#### Scenario: Password changed

- **WHEN** a user successfully changes their password in the settings
- **THEN** a success toast confirms the change
- **AND** no inline confirmation text is shown in the password section

#### Scenario: Verification link requested again

- **WHEN** a user requests a new email verification link and the request completes
- **THEN** a toast shows the existing non-disclosing confirmation text
- **AND** the verification instructions on the page remain unchanged

#### Scenario: Share link copied

- **WHEN** the owner copies a recipe's share link
- **THEN** a success toast confirms that the link was copied

#### Scenario: Toast closes

- **WHEN** a success toast is shown
- **THEN** it closes automatically after a short time
- **AND** the user can close it earlier

### Requirement: Keep success feedback across navigation

A success toast SHALL remain visible when the action that triggered it
navigates to another page, and SHALL NOT reappear after it has closed or when
the user navigates again.

#### Scenario: Save navigates away from the form

- **WHEN** a recipe save succeeds and the application leaves the recipe form
- **THEN** the success toast remains visible on the page that follows

#### Scenario: Later navigation

- **WHEN** the user navigates to another page after a success toast was shown
- **THEN** that confirmation is not shown again as inline text or as a new toast

### Requirement: Inform about stored changes pending synchronization

When the server confirmed a recipe save or deletion that synchronization has
not delivered yet, the application SHALL inform the user with an
informational toast that stays visible longer than a plain success toast and
explains that the change appears once synchronization works again.

#### Scenario: Save pending synchronization

- **WHEN** a recipe save is stored but synchronization does not deliver it in time
- **THEN** an informational toast explains that the recipe was saved and appears once synchronization works again
- **AND** it is not presented as an error

#### Scenario: Deletion pending synchronization

- **WHEN** a recipe deletion is stored but synchronization does not deliver it in time
- **THEN** an informational toast explains that the recipe was deleted and disappears from the overview once synchronization works again

### Requirement: Announce success feedback accessibly

Toasts SHALL be announced to assistive technology through a polite live
region without moving keyboard focus.

#### Scenario: Toast is announced

- **WHEN** a success or informational toast appears
- **THEN** its message is announced politely by assistive technology
- **AND** keyboard focus stays where it was

### Requirement: Keep failures and page states out of toasts

Failed requests, validation errors and texts that describe the current state
of a page SHALL remain presented inline in their context as specified by
`error-presentation` and the respective capabilities. A failed action SHALL
NOT show a success toast.

#### Scenario: Request fails

- **WHEN** saving a recipe, avatar, password or sharing state, deleting a recipe, or copying a share link fails
- **THEN** the error is shown inline in its context
- **AND** no success toast appears

#### Scenario: Page state text

- **WHEN** a page shows a lasting state, such as password recovery instructions, email verification instructions or a synchronization warning
- **THEN** that text remains on the page and is not replaced by a toast
