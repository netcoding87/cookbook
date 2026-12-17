# Spec Delta

## MODIFIED Requirements

### Requirement: Show deployed build version

The About page SHALL identify the deployed build by its build date and short source commit identifier. When photo recognition is configured, the About page SHALL also show the identifier of the configured recognition model alongside the build information. It SHALL NOT show any other recognition settings, such as the service address, credentials or limits.

#### Scenario: View deployed version

- **WHEN** a signed-in user opens the About page in a deployed build
- **THEN** the page shows the build date and short source commit identifier for that build

#### Scenario: Recognition model configured

- **WHEN** photo recognition is configured and a signed-in user opens the About page
- **THEN** the build information includes the configured recognition model identifier
- **AND** no recognition service address, credential or limit is shown or delivered to the browser

#### Scenario: Recognition not configured

- **WHEN** photo recognition is not configured, including when only a model identifier is set without a valid service address
- **THEN** the build information shows no recognition model entry

#### Scenario: Recognition model unavailable to signed-out requests

- **WHEN** a request without a valid session asks for the recognition model
- **THEN** the request is rejected and no model identifier is returned

#### Scenario: Runtime information cannot be loaded

- **WHEN** the recognition model information cannot be loaded
- **THEN** the page reports that the build information is unavailable and offers a retry instead of omitting the entry silently
