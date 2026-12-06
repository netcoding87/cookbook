# Proposal

## Why

The recipe overview offers two layouts for the same content. Keeping only the
tile layout simplifies the overview and makes room for the creation action
in the overview controls.

## What Changes

- Always display recipes as tiles and remove the list layout and layout switch.
- Place sorting before filtering and the "Rezept anlegen" action at the right.
- Preserve filtering, sorting, recipe actions, and creation behavior.
- Remove list-view requirements and update focused tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-management`: Present recipes exclusively as tiles and place the
  creation action at the right of the overview controls.

## Impact

- Recipe overview component and its focused tests.
- Recipe management specification.
- No data, API, or dependency changes.
