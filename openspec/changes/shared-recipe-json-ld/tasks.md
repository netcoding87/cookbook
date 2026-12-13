# Tasks

## 1. Structured data mapping

- [x] 1.1 Add `parseGermanDuration` that converts readable times such as `1 Std. 30 Min.`, `45 Minuten`, `ca. 1,5 h` to ISO 8601 and returns null otherwise; verify with unit tests, including a round trip with `formatIsoDuration`
- [x] 1.2 Add `toSchemaOrgRecipe` in `src/lib/recipe-structured-data.ts` mapping a stored recipe to schema.org `Recipe` (design decision 3): category and unit names, ingredient texts, `HowToStep` per paragraph, list item or heading, `isBasedOn` only for http(s) sources, no rating or rest time; verify with unit tests for every field and for empty values
- [x] 1.3 Add a serializer for the JSON-LD script that escapes `<`, `>`, `&`, U+2028 and U+2029; verify with a test where a name containing `</script><script>` round-trips through `JSON.parse` and the output contains no `</script`

## 2. Shared page

- [x] 2.1 Extend the shared recipe metadata lookup to load the shared recipe fields and return the structured data (with the absolute image link from `BETTER_AUTH_URL` when the recipe has an image) for available shares only; verify with tests for available, unavailable, error and missing-origin cases, and that the no-store headers are still set
- [x] 2.2 Render the structured data as `<script type="application/ld+json">` in the head of `/share/$token` and nothing for unavailable or failing links; verify with route head tests
- [x] 2.3 Update the README section about sharing to mention the published structured data; verify the text matches the behavior

## 3. Import of foreign share links

- [x] 3.1 Recognize share-link paths regardless of origin and, for such pages, use the structured data's http(s) `isBasedOn` as the source instead of the page link; verify with mapper and import tests that no share link or token reaches any recipe field, and that other pages still get their link as the source
- [x] 3.2 For pages recognized as share links, take over `keywords` (array or comma-separated text) as tags and `recipeCategory` as category when it matches a category name case-insensitively; verify with mapper tests for both keyword forms, a matching and an unknown category, and that other pages still leave tags and category empty
- [x] 3.3 Update the AGENTS.md import conventions if the share-link rule changes; verify with `npm run format`

## 4. Verification

- [x] 4.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format` and `npm run build`; verify all pass
- [x] 4.2 With a running production build on a throwaway Docker database, verify without JavaScript that an enabled shared page contains the JSON-LD (escaped for a script-breaking name) and an unavailable one none, with no-store/no-referrer/noindex headers; feed that HTML under a foreign share link through the real import mapping and image preparation and verify all published fields including tags, category and image arrive without the token; verify in headless Chrome that the shared page renders without errors. (A second local instance cannot fetch the first over HTTP because the import blocks internal addresses by design.)

## Workflow follow-up

- Archive this change on its feature branch before merging to master.
