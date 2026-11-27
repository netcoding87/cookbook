# Proposal

## Why

Local development should use only the Vite server on the host instead of an
app container.

## What Changes

- The default local Compose configuration starts only PostgreSQL and ElectricSQL.
- The README describes a single local development workflow using Vite.
- The production Compose setup with an app container remains unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-deployment`: Local Compose startup and Vite development are
  clearly distinguished.

## Impact

The local Compose override, README, and agent rules are affected. Deployment
using the production Compose file remains unchanged.
