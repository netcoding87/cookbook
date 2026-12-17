# Proposal

## Why

Signed-in users can import recipes from photos, but they cannot see which
recognition model processes their photos. Showing the configured model on the
About page makes the deployment more transparent without exposing operator
settings such as the service address or credentials.

## What Changes

- The About page shows the configured photo recognition model as an additional
  entry in its "Version" section, labelled "Fotoerkennung".
- The entry appears only when photo recognition is fully configured, i.e. when
  photo import is enabled. Otherwise the entry is omitted.
- Only the model identifier is exposed to signed-in users. The recognition
  service address, API key and daily limit stay on the server.
- The photo import dialog is unchanged and does not show the model.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-transparency`: the deployed build version requirement also
  covers showing the configured photo recognition model.

## Impact

- About page (`src/components/about/AboutPage.tsx`) loads runtime information
  in addition to the static build assets.
- New authenticated server function that returns the recognition model from
  the existing recognition configuration (`src/lib/recipe-import/`).
- README section "About page and build information" documents the new entry.
- No new environment variables, dependencies or database changes.
