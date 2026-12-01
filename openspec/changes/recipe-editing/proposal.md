# Proposal

## Why

The current application stores only a recipe name, so it cannot capture or
edit the information needed to cook a recipe. The legacy application provides
the functional reference for the first complete recipe editor.

## What Changes

- Replace name-only creation with a form for the legacy recipe fields and add
  editing from the existing recipe list.
- Support ordered ingredients, predefined categories and units, reusable
  personal tags, formatted preparation text, and optional recipe images.
- Validate recipe data on the server, protect ownership and session isolation,
  and detect concurrent edits without discarding the user's changes.
- Preserve existing recipes and provide clear feedback for unsaved changes,
  invalid input, persistence failures, and synchronization errors.
- Keep the dashboard redesign and recipe detail display outside this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Expand recipe content, creation, editing, validation,
  image handling, and conflict-aware persistence.

## Impact

- Recipe schema and generated PostgreSQL migrations, authenticated recipe
  APIs, session-scoped synchronization, and recipe forms.
- Image processing and storage, rich-text editing, and associated input
  validation may affect dependencies and deployment resource usage.
- Existing name-only recipes must remain accessible and editable.
