# Spec Delta

## MODIFIED Requirements

### Requirement: Publish the application image

The system SHALL build and publish a Linux amd64 application image to Docker
Hub when changes are pushed to `master` and all automated checks and test
levels passed for that commit. Registry credentials MUST be provided as
GitHub Actions secrets.

#### Scenario: Publish a successful build

- **WHEN** a push to `master` is processed, all checks and test levels pass, and the build succeeds
- **THEN** the application image is published with the `latest` tag

#### Scenario: Tests fail before publication

- **WHEN** a push to `master` is processed and any check or test level fails
- **THEN** the workflow reports failure and does not publish a new image

#### Scenario: Build or registry authentication fails

- **WHEN** the build or registry authentication fails
- **THEN** the workflow reports failure and does not publish a new image
