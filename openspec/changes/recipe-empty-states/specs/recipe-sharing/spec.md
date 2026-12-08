## ADDED Requirements

### Requirement: Explain unavailable shared recipes

The shared-recipe page SHALL present an illustrated unavailable state when a
share link is invalid, disabled, or deleted. The state SHALL contain a prominent
terracotta-accented illustration, a heading, and descriptive text, without a
call-to-action button.

#### Scenario: Unavailable share link

- **WHEN** a visitor opens an invalid, disabled, or deleted share link
- **THEN** the page explains that the shared recipe is unavailable
- **AND** no recipe content, recipe image, or call-to-action button is shown

#### Scenario: Shared recipe loading failure

- **WHEN** loading a shared recipe fails for a reason other than an unavailable link
- **THEN** the failure is reported rather than shown as an unavailable link
