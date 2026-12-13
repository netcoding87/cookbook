# Proposal

## Why

Creating a recipe currently requires typing every field by hand, even when the
recipe already exists in structured form on a recipe website or as a shared
recipe in Cookbook itself. Importing from a link removes this retyping and lays
the shared import foundation that a later photo-based import will build on.

## What Changes

- Add a link import: a signed-in user enters a URL, the server extracts the
  recipe, and the result fills the existing recipe form as an unsaved,
  editable draft. Nothing is saved until the user reviews and saves the draft
  through the existing save flow.
- Offer the import on the "Rezept anlegen" page, above the form inside its
  panel: a discreet line "Rezept schon online? Aus Link importieren" opens a
  dialog for the link. The user can try several links in a row without
  leaving the form; a new import replaces the form content without asking as
  long as the user has not edited it since the last import. The line leaves
  room for further import sources such as photos. The import is not offered
  when editing an existing recipe, and the recipe overview keeps its single
  "Rezept anlegen" action.
- Support two kinds of links:
  - Share links of this Cookbook instance, resolved directly from the database
    through an enabled share token. The import creates a copy with a new recipe
    ID; the original recipe and its share are not changed.
  - External recipe pages (for example chefkoch.de) that publish
    schema.org/Recipe structured data as JSON-LD. Pages without such data are
    reported as unsupported; no AI-based extraction is part of this change.
- Map imported data onto the existing recipe model: name, subtitle or
  description, servings, preparation, cooking and rest times, ingredients with
  amount and a predefined unit where recognizable, sanitized preparation steps,
  and the source URL. Values that cannot be mapped reliably or are personal,
  such as categories, ratings, page keywords, or unknown units, are left empty
  or kept as text for the user to complete. Copies of shared Cookbook recipes
  keep their content, including tags and category, but not the rating.
- Import the recipe image when available, validated and stripped of metadata
  like an uploaded image, as part of the unsaved draft.
- Fetch external pages only on the server with protections against requests to
  private or internal addresses, limited redirects, timeouts, size limits, and
  per-user rate limiting. Report unreachable, blocked, unsupported, and invalid
  pages to the user with targeted messages.
- Add an "add to my recipes" action to the shared-recipe page for signed-in
  visitors. It uses the same import as pasting the share link. Signed-out
  visitors keep the existing account prompt.
- Keep share tokens out of logs and synchronization during imports. Block
  starting an import while recipe synchronization has failed, consistent with
  other recipe mutations.

## Capabilities

### New Capabilities

- `recipe-import`: creating a recipe draft from an external source. Covers the
  import entry point, supported link types, structured-data extraction and
  mapping, image import, safe server-side fetching, review before saving, and
  import error reporting. A later photo import extends this capability.

### Modified Capabilities

- `recipe-sharing`: the shared-recipe page offers signed-in visitors an action
  to add the shared recipe to their own recipes as an editable draft.

## Impact

- New server route for link imports (authenticated, rate-limited) and a server
  module for safe fetching, JSON-LD extraction, ingredient and duration
  parsing, and mapping onto `recipeSchema`.
- Recipe editor (`RecipeEditorPage`, `RecipeDraftContext`, `RecipeForm`): start
  a new recipe from a prefilled draft, including a pending image.
- `RecipeEditorPage` for new recipes: an import entry above the form whose
  dialog refills the form after each successful import.
- `SharedRecipePage` and shared-recipe route: detect a signed-in visitor and
  show the add action without exposing account information to signed-out
  visitors. The action opens the "Rezept anlegen" page, which imports the
  shared recipe automatically.
- Reuses `validateRecipeImage`, `sanitizeRecipePreparation`, the share token
  lookup, and the existing atomic recipe and image save. No database schema
  change is expected. A small HTML parsing dependency may be added if extracting
  JSON-LD without one proves unreliable.
- README and AGENTS.md: document the import and its fetching safeguards.
