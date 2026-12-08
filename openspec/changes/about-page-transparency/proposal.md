# Proposal

## Why

Users currently have no in-app way to see what application functionality has changed or which software dependencies Cookbook uses. A single “About Cookbook” page will make release information and the dependency inventory accessible from the signed-in interface.

## What Changes

- Add an “About Cookbook” page showing the build date and short commit SHA as the deployed version.
- Show an automatically generated changelog from `feat` and `fix` commits.
- Show a complete CycloneDX software bill of materials, including transitive dependencies.
- Add an “About Cookbook” entry to the signed-in avatar menu.

## Capabilities

### New Capabilities

- `application-transparency`: Expose deployed version information, user-visible functionality changes, and the application's software bill of materials.

### Modified Capabilities

- `signed-in-navigation`: Add an accessible link to the About page in the signed-in avatar menu.

## Impact

- The signed-in route tree and avatar menu will gain an About page entry and route.
- The production build workflow will provide build metadata and generate changelog and CycloneDX SBOM assets for the application.
- The About page will present the generated assets without requiring database changes.
