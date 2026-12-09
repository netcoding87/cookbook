# Proposal

## Why

Shared recipe links currently identify every page as "Cookbook", so recipients
cannot tell which recipe a link refers to from its title or link preview.

## What Changes

- Include the current recipe name in the page title and Open Graph title of an
  enabled shared recipe, using the format "Cookbook - <recipe name>".
- Make this metadata available in the initial HTML so link-preview clients can
  read it without running JavaScript.
- Keep unavailable and failed shares generic, and preserve existing shared
  response privacy and cache protections.
- Do not add a preview image or change the content of private recipe pages.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-sharing`: Identify available shared recipes in browser titles and
  link-preview metadata without disclosing unavailable recipes.

## Impact

- Shared recipe route, server-side data loading, document metadata, and tests.
- Link-preview services may request a share URL and independently retain or
  display its metadata; their behavior is outside the application's control.
