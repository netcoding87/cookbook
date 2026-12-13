# Proposal

## Why

A share link of another Cookbook instance cannot be imported. The import treats
it like any external page and looks for schema.org `Recipe` JSON-LD, but the
shared recipe page only sends its title in the initial HTML and loads the
recipe in the browser. Publishing the shared recipe as structured data lets
other instances, and other recipe tools, read it through the existing import
of external pages.

## What Changes

- The shared recipe page includes the recipe as schema.org `Recipe` JSON-LD in
  its initial HTML when the share link is enabled. Unavailable links and
  lookup failures include no recipe data.
- The structured data contains the name, subtitle, category, tags, servings,
  preparation and cooking times, ingredients, preparation steps, an absolute
  link to the shared image, and the original source if it is a web link. It
  excludes the rating and anything that is not visible on the shared page.
- Importing a page whose link is a Cookbook share link of another instance
  does not use that link as the recipe source. The source is the original
  source published in the structured data, if any. Share links and tokens thus
  stay out of recipe fields, as for share links of this instance.
- For such share links the import also takes over the tags and, if its name
  matches a category of the importing instance, the category. Other external
  pages keep leaving both empty.
- Builds on `import-recipe-from-link`, which is archived.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recipe-sharing`: the shared recipe page publishes the recipe as schema.org
  `Recipe` structured data in its initial HTML.
- `recipe-import`: imports of external pages that are Cookbook share links
  keep the share link out of the source field and take over tags and category.

## Impact

- `src/routes/share.$token.tsx` and the shared recipe metadata server function
  (`src/lib/shared-recipe-metadata.ts`, `src/lib/shared-recipe.server.ts`):
  load the full shared recipe for server rendering and add a JSON-LD script to
  the page head.
- New mapping from stored recipes to schema.org data, including text-to-ISO
  duration conversion, next to the existing import mapping in
  `src/lib/recipe-import/`.
- `src/lib/recipe-import/schema-org.ts` and `import.server.ts`: source, tag,
  and category handling for foreign share links.
- No new dependencies, database changes, or interfaces. Shared responses keep
  their no-store, no-referrer, and noindex headers.
