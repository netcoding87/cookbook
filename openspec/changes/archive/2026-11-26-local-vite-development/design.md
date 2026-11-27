# Design

## Context

The production Compose file contains the app and ElectricSQL. The local
override adds PostgreSQL and is automatically included when Compose is started
locally.

## Goals / Non-Goals

- Start only PostgreSQL and ElectricSQL through Compose by default for local development.
- Run the app locally through the Vite server and document this workflow.
- Do not change the production Compose file or deployment.

## Decisions

The local override assigns the app service its own Compose profile. This keeps
it inactive during a standard local Compose startup, while the production
Compose file continues to start the app service unchanged. The README documents
migrations and Vite startup as separate steps.

## Risks / Trade-offs

An app container already running from an older configuration is not stopped
automatically by the profile change and may occupy the Vite port.
