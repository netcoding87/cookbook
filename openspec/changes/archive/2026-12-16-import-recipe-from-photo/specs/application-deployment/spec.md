# Spec Delta

## ADDED Requirements

### Requirement: Configure optional photo recognition

The application SHALL treat photo recognition as optional runtime
configuration of an OpenAI-compatible endpoint and model, an API key where
the service requires one, and a daily photo import limit. The application SHALL start and provide all other
functionality without it. Credentials MUST be provided as secure runtime
configuration and MUST NOT be stored in the repository.

#### Scenario: Deploy without photo recognition

- **WHEN** the application is deployed without photo recognition configuration
- **THEN** the application starts and all other functionality, including the link import, works
- **AND** the photo import is not offered

#### Scenario: Configure a recognition service

- **WHEN** an operator configures endpoint and model of an OpenAI-compatible service with image input, and its API key where required
- **THEN** signed-in users are offered the photo import
- **AND** the API key is read from runtime configuration and is not exposed to browsers or logs

#### Scenario: Incomplete configuration

- **WHEN** the endpoint or the model is missing
- **THEN** the photo import is not offered and the application still starts
