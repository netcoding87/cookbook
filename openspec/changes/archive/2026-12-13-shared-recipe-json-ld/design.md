# Design

## Context

- `/share/$token` loads only metadata on the server
  (`getSharedRecipeMetadata` → `resolveSharedRecipeMetadata`, the recipe name)
  for the title. `SharedRecipePage` fetches the recipe from
  `/api/shared-recipe` in the browser. The image comes from
  `/api/shared-recipe-image?token=…`, which strips metadata and sends
  `no-store`, `no-referrer`, and `noindex` headers.
- The importer (`import-recipe-from-link`) resolves share links of this
  instance from the database by origin (`BETTER_AUTH_URL`). Every other link
  goes through `safeFetch`, `findJsonLdRecipe`, and `mapSchemaOrgRecipe`, which
  set the page link as the source.
- Times are free text in the database. The form shows the formats that
  `formatIsoDuration` produces (`1 Std. 30 Min.`), but users can type anything.
- Preparation is sanitized HTML made of paragraphs, lists, and inline marks.

## Goals / Non-Goals

**Goals:**

- A share link of one instance imports on another instance with name, subtitle,
  servings, times, ingredients, preparation steps, image, and web source.
- Valid schema.org data, so other recipe tools can read it too.

**Non-Goals:**

- A Cookbook-specific exchange format or round-trip of difficulty and rest
  time, which schema.org has no properties for.
- Taking over category and tags from external pages that are not share links
  (for example Chefkoch keywords are search terms, not tags).
- Search engine visibility. Shared pages stay `noindex`.
- Rendering the shared page from the server-loaded recipe. The browser fetch
  stays as it is.

## Decisions

### 1. Extend the existing metadata loader

The route loader's server function returns the structured data with the name
when the share is available. `head()` adds it as a
`<script type="application/ld+json">` next to the titles. There is one lookup
and one place that sets the shared response headers. Unavailable and error
results carry no data, so no script is rendered.

Alternative: a separate server function or a second loader. That means two
database round trips per page and two places to keep headers in sync.

### 2. Serialize safely into the script element

`JSON.stringify` the object, then replace `<`, `>`, `&`, U+2028, and U+2029
with `\u` escapes. The JSON stays equivalent, and no recipe text can close
the script element. A test uses a name containing `</script><script>`.

### 3. Map the stored recipe in a pure function

Put `toSchemaOrgRecipe(recipe, { imageUrl, pageUrl })` in
`src/lib/recipe-structured-data.ts`. It is a pure function and lives outside
the import folder, because publishing is not importing. It reuses the unit
names from `recipe-options` and the category names. Output:

| Recipe field | schema.org property |
| --- | --- |
| name | `name` |
| subtitle | `description` |
| category | `recipeCategory` (category name) |
| tags | `keywords` (array of texts, so tags containing commas survive) |
| servings | `recipeYield` |
| preparationTime / cookingTime | `prepTime` / `cookTime` (ISO 8601, see 4) |
| ingredients | `recipeIngredient`, `"<amount> <unit name> <name>"` with empty parts left out |
| preparations | `recipeInstructions`, one `HowToStep` per `p`/`li`/heading, plain text |
| image | `image`, absolute URL of the shared image |
| source | `isBasedOn`, only if it is an http(s) URL |

Rest time has no schema.org property and is left out. The rating, IDs, and
revision are never included.

### 4. Convert free-text times to ISO 8601 where unambiguous

`parseGermanDuration(text)` accepts a sequence of `<number> <unit>` parts with
the units `Tag/Tage`, `Std./Stunde(n)/h`, and `Min./Minute(n)/min`, decimal
commas, and optional `ca.`. Anything else returns `null`, and the property is
left out. It is the inverse of `formatIsoDuration` for its own output, and a
round-trip test covers that.

Alternative: always publish the raw text. That is invalid for `prepTime` and
`cookTime` and would be dropped by the importer anyway.

### 5. Absolute image link from the public origin

The image URL is `${BETTER_AUTH_URL}/api/shared-recipe-image?token=…`. This is
the same origin that the importer uses to recognize local share links. If the
origin is not configured, `image` is left out.

The token in this link is the same token as in the page's own URL and in the
`<img>` the page already renders, so the page does not disclose anything new.
The spec allows this one exception in the metadata protection scenario.

Alternative: leave the image out. That makes cross-instance imports lose the
image, which is the field users miss most.

### 6. No share link as source on foreign instances

`mapSchemaOrgRecipe` receives the page URL. If its path matches
`/share/<valid token>` (the existing `share-link` pattern without the origin
check), it uses `isBasedOn` (http(s) only) as the source, or none, instead of
the page URL. This keeps share tokens out of recipe fields regardless of which
instance created the link. A site with the same path shape loses only the
automatic source, which the user can still enter.

Alternative: detect Cookbook pages by a marker in the JSON-LD. A marker can be
copied and does not prove anything, while the path check also covers older
deployments.

### 7. Take over tags and category from foreign share links

For pages recognized as share links (decision 6) the mapper also reads:

- `keywords`: an array of texts, or a comma-separated text, becomes the tags,
  trimmed, without empty entries and duplicates.
- `recipeCategory`: the first text is matched case-insensitively against the
  category names of `recipe-options`. A match sets the category id; otherwise
  the category stays empty. Category ids are not published, because they are
  an internal detail that could differ between versions.

The rule is limited to share links, because other sites use these properties
for search terms and their own taxonomies, which would clutter the tags and
rarely match a category.

## Risks / Trade-offs

- [Wider server work per shared page view: the full recipe is loaded instead
  of only the name] → A single indexed row read, and the browser fetch already
  does the same.
- [The image link in the HTML exposes the token to programs that parse the
  page] → They already have the token from the page URL. Responses stay
  `no-store`/`no-referrer`, and the importer never logs links.
- [Free-text times in unusual formats are dropped from the structured data] →
  They still show on the page. The importer leaves the field empty for the
  user to fill in.
- [Cross-instance import only works once the sharing instance is deployed with
  this change] → Expected. Older instances keep reporting "unsupported".

## Migration Plan

Archive `import-recipe-from-link` first, so the `recipe-import` capability
exists for this change's delta. Then deploy normally. There are no data
changes. Rollback removes the script element only.
