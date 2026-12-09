# Proposal

## Why

Visitors can read a shared recipe but have no clear path from that experience to the Cookbook application. A discreet account prompt can introduce the app while preserving the recipe as the focus.

## What Changes

- Add a subtle account creation and sign-in prompt below successfully loaded shared recipe content, separated from the recipe by a horizontal divider matching the signed-in recipe sharing section, and link it to the application entry point.
- Keep unavailable shared-recipe pages free of calls to action.
- Preserve the existing post-authentication destination at the application home page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-sharing`: Define an account sign-up/sign-in entry point beneath available shared recipes.

## Impact

- Shared recipe reading view in `src/components/recipes/SharedRecipePage.tsx`.
- Existing authentication entry point at `/`; no authentication or account-flow changes are required.
- `recipe-sharing` specification.
