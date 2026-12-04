# Proposal

## Why

Publishing a consistent container image through GitHub Actions allows Dokploy
to deploy the application separately from its supporting Compose services.

## What Changes

- Build and publish the application image to Docker Hub on pushes to `master`.
- Remove the application service from Compose; run the app with Vite locally
  and deploy the published image as a separate Dokploy application.
- Document registry credentials, image access, and the externally configured
  Docker Hub webhook that triggers Dokploy to pull and redeploy the image.
- Document separate runtime configuration and private connectivity between the
  application, PostgreSQL, and ElectricSQL.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-deployment`: Publish a production image, deploy it separately
  from Compose, and run the local application with Vite.

## Impact

- GitHub Actions, Docker Hub, the production Compose configuration, the local
  Compose override, and deployment documentation.
- Operators must configure registry credentials and the webhook outside the
  repository. No application API or database schema changes are expected.
