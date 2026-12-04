# Design

## Context

See `proposal.md` for the motivation and `specs/recipe-management/spec.md` for
the behavior contract. The recipe list currently calls the existing collection
delete mutation immediately and reports persistence failures in the list.
`SettingsPage` already uses a Chakra dialog with its cancel action focused
initially.

## Goals / Non-Goals

**Goals:**

- Require an explicit confirmation before invoking recipe deletion.
- Identify the selected recipe in the confirmation dialog and focus the safe
  cancel action when it opens.
- Preserve the existing persistence and error-reporting behavior.

**Non-Goals:**

- Change recipe ownership checks, deletion APIs, or persistence.
- Add typed-name confirmation or a new dialog abstraction.

## Decisions

- Use Chakra's existing dialog pattern in the recipe list rather than
  `window.confirm`. This keeps the interaction consistent with the app and
  supports a recipe-specific prompt and controlled initial focus without adding
  a dependency.
- Keep the selected recipe as the dialog target. Only the explicit confirm
  action calls the existing delete mutation with that recipe's ID; cancel
  closes the dialog without changing collection state.
- Reuse the current persistence wait and visible error handling. A failed
  confirmed deletion remains an error and does not report success.

## Risks / Trade-offs

- [The confirmation can be accidentally bypassed by a future UI action] ->
  Keep the mutation invocation behind the dialog's explicit confirm action and
  cover cancel and confirm behavior in the recipe-list tests.

## Migration Plan

No data migration or API deployment is required. The change is limited to the
recipe-list interaction and its tests; reverting the UI restores the previous
immediate-delete behavior.
