# local-recipe-seeding Specification

## Purpose

Provide a safe, repeatable way to populate a local developer database with
sample recipes belonging to an existing account.

## Requirements

### Requirement: Seed recipes for an existing user

The local seed command SHALL accept an existing user's email and add ten
sample recipes owned by that user.

#### Scenario: Seed an existing user

- **WHEN** the command runs against a migrated local database with an existing user's email
- **THEN** ten sample recipes are available to that user
- **AND** recipes owned by other users remain unchanged

#### Scenario: Varied sample details

- **WHEN** a user seeds the sample recipes
- **THEN** the samples include varied ingredient quantities and units, portions, times, and tags
- **AND** optional details vary, with some values left unset
- **AND** no sample has an image

#### Scenario: User does not exist

- **WHEN** the supplied email does not identify an existing user
- **THEN** the command fails without creating recipes

#### Scenario: Invalid arguments

- **WHEN** the user supplies no email or more than one argument
- **THEN** the command fails with usage guidance

### Requirement: Preserve existing recipes on repeated runs

The command SHALL add missing samples without overwriting existing recipes.

#### Scenario: Repeat a successful seed

- **WHEN** the command is rerun for the same user
- **THEN** existing sample recipes remain unchanged and no duplicates are created

#### Scenario: Restore a deleted sample

- **WHEN** a sample recipe has been deleted and the command is rerun
- **THEN** the missing sample is recreated and the remaining recipes are unchanged

#### Scenario: Seed different users

- **WHEN** the command runs for two different existing users
- **THEN** each user has their own distinct sample recipes

### Requirement: Restrict seeding to local databases

The command SHALL reject database URLs that do not identify a local PostgreSQL
endpoint or that contain query parameters.

#### Scenario: Remote or invalid database URL

- **WHEN** the database URL is missing, invalid, remote, or contains query parameters
- **THEN** the command fails before connecting or modifying data

### Requirement: Seed atomically and report failures

The command SHALL apply all additions in one transaction and report failures
without exposing credentials.

#### Scenario: An insertion fails

- **WHEN** an error occurs while creating sample recipes
- **THEN** all changes made by that run are rolled back
- **AND** the command exits unsuccessfully and reports the failure without credentials

#### Scenario: Seed completes

- **WHEN** the command completes successfully
- **THEN** it reports how many samples were added and how many already existed

### Requirement: Document optional local setup

The getting-started instructions SHALL describe seeding as an optional local
step after migrations and identify an existing account as a prerequisite.

#### Scenario: Fresh local setup

- **WHEN** a developer follows the setup instructions and has no account
- **THEN** the instructions explain that they must start the app and register
  before running the seed command
