# Proposal

## Why

Production deployments currently build the application from the repository.
Publishing a consistent container image through GitHub Actions allows Dokploy
to deploy the same image whenever a new version is published.

## What Changes

- Build and publish the application image to Docker Hub on pushes to `master`.
- Configure production Compose to use the published image while preserving the
  optional locally built app container.
- Document registry credentials, image access, and the externally configured
  Docker Hub webhook that triggers Dokploy to pull and redeploy the image.
- Keep runtime configuration, PostgreSQL, ElectricSQL, and public routing
  responsibilities unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-deployment`: Publish a production image and consume it in the
  Compose deployment while preserving local development behavior.

## Impact

- GitHub Actions, Docker Hub, the production Compose configuration, the local
  Compose override, and deployment documentation.
- Operators must configure registry credentials and the webhook outside the
  repository. No application API or database schema changes are expected.
