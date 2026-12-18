# dependency-maintenance Specification

## Purpose

Keep npm packages, the Node runtime, service images and CI actions current
through automated update proposals that pass the same checks as any other
change, and decide which updates may reach production without manual review.

## Requirements

### Requirement: Propose updates as pull requests

The project SHALL receive dependency, Node runtime, Docker image and GitHub
Actions updates as pull requests from separate branches, titled as
Conventional Commits. Update pull requests SHALL require the same checks as
every other pull request to `master` and SHALL NOT bypass the branch rules.

#### Scenario: New release of a dependency

- **WHEN** a newer version of a dependency used by the application is released
- **THEN** a pull request updating it is opened from its own branch
- **AND** its title follows the Conventional Commits format

#### Scenario: Required checks on an update

- **WHEN** an update pull request is opened
- **THEN** the checks `checks`, `unit`, `integration` and `e2e` run for it
- **AND** it cannot be merged before they pass

### Requirement: Wait for release maturity

The project SHALL propose a package or image release only after it has been
published for at least three days, and SHALL bundle update proposals into a
weekly schedule.

#### Scenario: Fresh release

- **WHEN** a package release is less than three days old
- **THEN** no update pull request for it is opened yet

#### Scenario: Release withdrawn within the waiting time

- **WHEN** a release is withdrawn before it is three days old
- **THEN** it is never proposed

### Requirement: Merge non-breaking updates automatically

Patch and minor updates of packages, runtimes and images whose current
version is 1.0 or higher SHALL be merged automatically once all required
checks pass. This includes runtime dependencies and build tools.

#### Scenario: Passing minor update

- **WHEN** an update pull request contains only a patch or minor update of a package at version 1.0 or higher
- **AND** all required checks pass
- **THEN** the pull request is merged without manual action
- **AND** the merge is published and deployed like any other `master` commit

#### Scenario: Failing minor update

- **WHEN** a required check of such an update pull request fails
- **THEN** the pull request stays open and is not merged

### Requirement: Review potentially breaking updates manually

Major updates, updates of packages whose current version is below 1.0, and
lockfile maintenance SHALL stay open for manual review and SHALL NOT be
merged automatically, even when all checks pass.

#### Scenario: Major update

- **WHEN** a major version of a dependency, the Node runtime, an image or an action is proposed
- **THEN** the pull request stays open until a maintainer merges or closes it

#### Scenario: Pre-1.0 package update

- **WHEN** a minor or patch update of a package with a current version below 1.0 is proposed
- **THEN** the pull request stays open until a maintainer merges or closes it

#### Scenario: Lockfile maintenance

- **WHEN** the lockfile is refreshed to newer transitive versions
- **THEN** the pull request stays open until a maintainer merges or closes it

### Requirement: Pin service images consistently

The production Compose configuration, the local Compose override and the
test environment SHALL reference service images by explicit version, not by
a moving tag such as `latest`. An image used in several places SHALL be
updated in all of them in the same pull request.

#### Scenario: ElectricSQL in production and tests

- **WHEN** the production Compose configuration and the test environment are compared
- **THEN** both reference the same explicit ElectricSQL version

#### Scenario: Image update across files

- **WHEN** a newer version of an image used in Compose and the test environment is proposed
- **THEN** one pull request updates every reference to it

### Requirement: Keep the Node version consistent

The Node version used for local development, in CI and in the application
image SHALL be updated together in one pull request.

#### Scenario: Node patch release

- **WHEN** a Node patch release is proposed
- **THEN** one pull request updates the development toolchain version, every CI workflow and the application image base

### Requirement: Limit updates to the current application

Update proposals SHALL cover only the current application and SHALL NOT
include the legacy application kept as reference material.

#### Scenario: Outdated legacy dependency

- **WHEN** a dependency of the legacy application is outdated
- **THEN** no update pull request is opened for it

### Requirement: Show pending updates

The project SHALL provide one overview of all pending, scheduled and
awaiting-review updates in the repository.

#### Scenario: Look up pending updates

- **WHEN** a maintainer wants to know which updates are pending
- **THEN** a single repository issue lists them, including updates waiting for release maturity or manual review
