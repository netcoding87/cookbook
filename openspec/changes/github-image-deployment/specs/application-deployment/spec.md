# Spec Delta

## ADDED Requirements

### Requirement: Publish the application image

The system SHALL build and publish a Linux amd64 application image to Docker
Hub when changes are pushed to `master`. Registry credentials MUST be provided
as GitHub Actions secrets.

#### Scenario: Publish a successful build

- **WHEN** a push to `master` is processed and the build succeeds
- **THEN** the application image is published with the `latest` tag

#### Scenario: Build or registry authentication fails

- **WHEN** the build or registry authentication fails
- **THEN** the workflow reports failure and does not publish a new image

### Requirement: Deploy the published image

Production Compose SHALL use the published application image and support
pulling the updated image for a Dokploy redeployment. The Docker Hub webhook
and Dokploy deployment configuration SHALL be managed outside the repository.

#### Scenario: Redeploy after publication

- **WHEN** the operator has configured a Docker Hub webhook and Dokploy to pull and redeploy the published image
- **AND** Docker Hub delivers the webhook after a successful publication
- **THEN** Dokploy can pull and run the new application image

#### Scenario: Run the optional local application container

- **WHEN** a developer starts the local app container using the local Compose override and container profile
- **THEN** the app can be built from the local source instead of requiring a published image
