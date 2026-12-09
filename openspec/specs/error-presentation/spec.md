# error-presentation Specification

## Purpose

Provide consistent, accessible feedback and recovery when application pages,
sections, or images cannot be displayed as expected.

## Requirements

### Requirement: Present page and section failures consistently

The application SHALL present failures that make a page or section unavailable
with an illustration, heading, description, and contextual action when one is
available. Section-level presentations SHALL remain proportionate to their
context and leave unaffected content usable.

#### Scenario: Page data cannot be loaded

- **WHEN** a recipe page, shared recipe page, session check, or About page cannot load its content
- **THEN** the affected page or content area shows an explanatory error presentation
- **AND** the error is not presented as an empty or successful result

#### Scenario: One section cannot be loaded

- **WHEN** the software inventory or password settings cannot be loaded
- **THEN** the affected section shows a compact error presentation
- **AND** other available sections remain usable

#### Scenario: Invalid password recovery link

- **WHEN** a password recovery link is invalid, expired, or already used
- **THEN** the application explains that the link is unavailable
- **AND** offers an action to request a new link

#### Scenario: Form or action failure

- **WHEN** validation or an action fails within an otherwise usable form or control
- **THEN** the failure remains visible in context without replacing the form or discarding its input

### Requirement: Distinguish broad error categories

Error presentations SHALL use distinct illustration categories for connection
or synchronization failures, unavailable content, and unexpected errors.
The application SHALL NOT identify a connection problem as the cause when that
cause is not known.

#### Scenario: Known connection failure

- **WHEN** a connection or synchronization failure prevents content from being current or available
- **THEN** the application uses the connection category and explains the impact

#### Scenario: Unavailable content

- **WHEN** a route or resource is known to be unavailable
- **THEN** the application uses the unavailable-content category
- **AND** preserves the existing privacy and action behavior of unavailable shared links

#### Scenario: Cause is unknown

- **WHEN** an unexpected failure has no established connection-related cause
- **THEN** the application uses the unexpected-error category without claiming the user is offline

### Requirement: Announce errors accessibly

The error presentation SHALL support `role="alert"` for errors requiring
immediate announcement, and its actions SHALL remain keyboard accessible.

#### Scenario: An error is displayed

- **WHEN** an actionable page or section failure is presented
- **THEN** its error message is exposed as an alert to assistive technology
- **AND** any offered action can be reached and activated by keyboard

### Requirement: Offer safe contextual recovery

The application SHALL offer a contextual retry or navigation action when one
can help. It SHALL prefer retrying the affected operation over reloading the
whole page, and SHALL NOT discard an open draft without warning.

#### Scenario: Retry a failed section

- **WHEN** retrying a failed request is supported
- **THEN** the user can retry that request without reloading unrelated content
- **AND** a repeated failure remains visible

#### Scenario: Retry with an unsaved draft

- **WHEN** a recovery action would discard an unsaved recipe draft
- **THEN** the user is warned before the draft is discarded

#### Scenario: Unknown route

- **WHEN** a user opens an unknown application route
- **THEN** a not-found presentation offers an appropriate navigation action

### Requirement: Recover from unexpected rendering failures

The application SHALL provide user-facing fallbacks for unexpected client-side
rendering failures in route content and the outer application shell. The shell
fallback SHALL remain usable when the normal visual provider fails.

#### Scenario: Route rendering fails

- **WHEN** a route's content throws an unexpected rendering error
- **THEN** the application presents an understandable unexpected-error state
- **AND** offers an appropriate recovery action

#### Scenario: Outer shell rendering fails

- **WHEN** the client-side application shell or visual provider throws a rendering error
- **THEN** an independent fallback communicates the failure and offers a recovery action

### Requirement: Contain image loading failures

The application SHALL contain image loading failures at the affected image and
keep the remaining page usable. An intentionally absent image SHALL NOT be
presented as a loading error.

#### Scenario: Recipe image cannot be loaded

- **WHEN** a recipe image fails to load in a list or reading view
- **THEN** a compact local fallback is shown instead of a broken image
- **AND** the rest of the recipe remains usable

#### Scenario: Avatar image cannot be loaded

- **WHEN** an avatar image cannot be loaded
- **THEN** an appropriate local fallback is shown without replacing the page

#### Scenario: No image was provided

- **WHEN** a recipe or account has no saved image
- **THEN** its normal placeholder or avatar fallback is shown without an error
