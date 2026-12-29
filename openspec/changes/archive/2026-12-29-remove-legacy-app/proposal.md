# Proposal

## Why

The rebuilt application has replaced the previous Electron app, which stayed
in `legacy/` only as reference material. It is no longer needed, adds 152
files to the repository, and needs exclusions in tooling, dependency updates
and documentation.

## What Changes

- Remove the `legacy/` directory with the previous application.
- Remove its exclusions from Prettier, ESLint, Docker and Renovate.
- Remove references to the legacy app from the README and agent
  instructions.
- Drop the dependency update requirement that only existed to exclude the
  legacy app, and describe the predefined categories and units without
  referring to the legacy app.
- Out of scope: any change to application behavior, categories or units.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dependency-maintenance`: removes "Limit updates to the current
  application", which only excluded the legacy app.
- `recipe-management`: "Choose predefined categories and units" no longer
  names the legacy app as the source of its lists; the lists stay the same.

## Impact

- `legacy/`, `.prettierignore`, `.dockerignore`, `eslint.config.js`,
  `renovate.json`, `README.md`, `AGENTS.md`.
- No application code, API, database or dependency changes.
