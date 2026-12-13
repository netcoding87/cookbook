# Design

## Context

See proposal.md for motivation and specs for the required behavior.

- New recipes are edited in `RecipeEditorPage`. Its unsaved state lives in the
  `RecipeDraftContext` ref (`initial`, `draft`, `image`), provided by
  `SignedInContent` for the signed-in app. A draft whose `draft` differs from
  `initial` or whose image action is not `keep` already counts as dirty and is
  protected by the unsaved-changes warning.
- Saving goes through `POST /api/recipes`, which validates `recipeSchema`,
  sanitizes the preparation, validates images with `validateRecipeImage`, and
  stores recipe and image atomically. An image change of
  `{ action: 'replace', file }` is the existing way to attach a new image.
- The shared-recipe page (`/share/$token`) lives outside `SignedInContent`, so
  no draft context or recipe scope is available there. It currently knows
  nothing about the visitor's session.
- Share tokens are 43-character URL-safe strings; enabled shares are resolved
  with a join on `recipe_share` and `recipes`.
- There is no rate-limiting infrastructure yet. The app runs as a single
  container image deployed by Dokploy.
- `htmlparser2` is already installed transitively through `sanitize-html`.

## Goals / Non-Goals

**Goals:**

- One server-side import pipeline that turns a link into a normalized draft,
  reusable by the later photo import.
- No new persistence: the import only reads; saving reuses the existing save
  route and its validation.
- Safe outbound fetching that cannot reach internal services.

**Non-Goals:**

- AI-based extraction, site-specific scrapers, or HTML heuristics for pages
  without JSON-LD.
- Importing share links of other Cookbook instances through the database; they
  are treated as external pages.
- Multi-instance rate limiting.
- Background or batch imports.

## Decisions

### 1. Import returns a draft; the client stores nothing server-side

`POST /api/recipe-import` with JSON body `{ url }` returns
`{ recipe, image?, imageFailed? }`, where `recipe` is a `recipeSchema`-shaped
object without `id`, `revision`, and `hasImage`, and `image` is
`{ contentType, data }` with base64 data. The client converts the image into a
`File`, creates a draft with a fresh `crypto.randomUUID()` ID, an empty
`initial`, and `image: { action: 'replace', file }`, stores it in the draft
context, and remounts the form of `/new` so it reads the new draft. The page is
not left; the import dialog closes and keeps the last link for the next
opening.

Because `initial` is empty, the draft is dirty and the existing unsaved-changes
protection applies without new code. The draft also keeps an `imported`
snapshot of the imported values and image. A new import replaces the form
without asking when the current draft is not dirty or still equals that
snapshot; otherwise the client asks with the existing discard message.
Replacing always covers the whole draft including the image; fields are never
merged.

Alternatives: saving the imported recipe immediately (rejected: no review, and
it would bypass the sync-failure gating of the editor); storing a temporary
import server-side and passing an ID (rejected: new persistence and cleanup for
no benefit). Base64 inflates the response by about a third, which is acceptable
for a single image capped at 10 MB.

### 2. Normalized import model in a shared module

A server module (`src/lib/recipe-import/`) defines an internal
`ImportedRecipe` (plain strings and arrays) and one mapper from it to the
recipe draft: trims values, sanitizes preparation with
`sanitizeRecipePreparation`, maps units, and validates the result with
`recipeSchema` before returning it. Each source produces an `ImportedRecipe`:

```
  link --+-- this instance's /share/<token> --> share source (DB)
         |
         +-- anything else ------------------> safe fetch --> JSON-LD source
                                                            |
                         ImportedRecipe <-------------------+
                               |
                               v
                   mapper --> validated draft (+ image)
```

The photo import in Change B adds another source producing `ImportedRecipe`.

### 3. Detecting this instance's share links

A link is a local share link when its origin equals the configured public
origin (`BETTER_AUTH_URL`, already required for authentication) and its path
matches `/share/<token>` with a valid token. The configured origin is used
instead of request headers, which clients can set freely. These links are resolved from the
database, never fetched over HTTP, so the server does not request itself and
the token never passes through the fetcher. Content and the stored image are
read directly; the image is re-encoded without metadata like the public shared
image. `rating` is dropped, and `source` is copied from the original recipe
only, never set to the share link.

### 4. Safe fetching with `undici` and a connect-time address check

Use `undici` (the library behind Node's `fetch`) with a dedicated `Agent` whose
`connect.lookup` resolves the hostname and rejects any address in a
`net.BlockList` of loopback, private, link-local, CGNAT, multicast,
unspecified, documentation, and IPv4-mapped IPv6 ranges. Checking at connect
time, rather than resolving beforehand, prevents DNS rebinding between check
and connect.

- Only `http:` and `https:` with default or explicitly given ports; no
  credentials in URLs.
- Redirects are followed manually (at most 5), re-checking scheme on each hop;
  the address check applies automatically to each new connection.
- Limits: 10 s total per request, 3 MB for HTML, 10 MB for images (aborted while
  streaming), `Accept` headers for HTML or images, and a generic
  `User-Agent` without user or deployment details.
- Image requests reuse the same fetcher.

Alternatives: Node's built-in `http`/`https` with a `lookup` hook (works, but
reimplements redirects, decompression, and timeouts); pre-resolving with
`dns.lookup` and then calling global `fetch` (vulnerable to DNS rebinding).

### 5. JSON-LD extraction with `htmlparser2`

Parse the HTML with `htmlparser2` (promoted to a direct dependency) and collect
the text of every `<script type="application/ld+json">`. Parse each block with
`JSON.parse`, ignoring invalid ones, then walk objects, arrays, and `@graph`
lists to find the first node whose `@type` is or contains `Recipe`. Properties
of that node that are only `{ "@id": ... }` references, such as an image
described elsewhere in the page's graph (as Chefkoch does), are replaced with
the referenced node from any block of the page.

Field mapping:

| schema.org | Recipe field | Rule |
| --- | --- | --- |
| `name` | `name` | required; missing name means unsupported |
| `description` | `subtitle` | only if at most 160 characters after stripping tags |
| `recipeYield` | `servings` | first value, as text |
| `prepTime`, `cookTime` | `preparationTime`, `cookingTime` | ISO 8601 to `1 Std. 30 Min.` |
| `performTime`/rest | `restTime` | not standardized; left empty |
| `recipeIngredient` | `ingredients` | ingredient parser (decision 6) |
| `recipeInstructions` | `preparations` | text to paragraphs; `HowToStep` to `<ol>`; `HowToSection` names to bold paragraphs, as the preparation sanitizer allows no headings |
| `image` | image | first URL of string, array, or `ImageObject` |
| page URL | `source` | final URL after redirects |
| `recipeCategory`, `keywords`, `aggregateRating` | none | left empty |

Alternatives: regex extraction (fragile with attributes and comments); a full
DOM like `jsdom` in production (heavy for this purpose).

### 6. Ingredient parser for German recipe text

A pure function splits `"<amount> <unit> <name>"`:

- Amount: integers, decimals with comma or dot, simple fractions and Unicode
  fractions (`½`), and ranges (`1-2`), kept as written in the amount text.
- Unit: matched case-insensitively against the predefined unit names and an
  alias table (for example `Gramm` to `g`, `Esslöffel` to `EL`, `Teelöffel` to
  `TL`, `Stück` to `St`, `Päckchen` to `Pk`, `Liter` to `l`, `Milliliter` to
  `ml`, `Bund` to `Bd`, `Blatt` to `Bl`, `Becher` to `B`, `Tasse` to `Tas`,
  `Messerspitze` to `Msp`), mapped to the unit ID.
- Anything not matching keeps the full text as name with null amount and unit.

### 7. In-memory rate limit per user

A fixed-window limiter keyed by user ID (10 imports per 10 minutes) in process
memory, checked before any fetch or database lookup, answering `429`.
Sufficient for the single-container deployment; documented as a limitation.

Alternative: a PostgreSQL-backed counter (deferred until there are multiple
instances).

### 8. Errors as stable codes

The route answers with `{ error, code }` where `code` is one of `invalid-url`,
`share-unavailable`, `fetch-failed`, `blocked-address`, `unsupported`,
`rate-limited`, or `unexpected`, plus a German message. The client shows the
message inline below the link field and keeps the link. Server logs record only
the code. All responses use `Cache-Control: no-store`; the route requires
`getRecipeSession` like other private recipe APIs.

### 9. Import entry points and sync gating

- Creation page: for new recipes only, `RecipeEditorPage` renders an import
  entry above `RecipeForm`, inside the existing app panel and separated from
  the form by a divider. It is one muted line in the style of the account
  prompt on the shared page: "Rezept schon online? Aus Link importieren",
  where the second part is a link-styled button that opens a controlled
  import `Dialog` with the link field, "Abbrechen", and "Importieren". The
  dialog closes after a successful import and stays open with an inline error
  otherwise; further links are tried by opening it again. The line is the
  extension point for Change B ("oder Foto scannen"). During a
  synchronization failure the submit is disabled with the existing warning, and
  the client re-checks the sync status before replacing the form.

  Alternatives: expanding the link field in place above the form
  (implemented and rejected in review in favor of the dialog, which keeps the
  form layout calm); a split menu button on "Rezept anlegen" with an import dialog
  (implemented first and rejected: it crowds the overview controls, needs
  extra actions in the empty state, and every further link means reopening
  the dialog from the overview); a separate "Importieren" button next to
  "Rezept anlegen" (rejected for the same crowding); an import button at the
  form's "Quelle" field (rejected: it would have to merge with existing input,
  would also appear when editing, and is hard to discover).
- Shared page: `SharedRecipePage` reads the session with the Better Auth client
  (`useSession`). With a verified session it renders "Zu meinen Rezepten
  hinzufügen" instead of the account prompt. The action navigates to `/new`
  and passes the share token in router history state, not in the URL. The
  import section reads the token once, clears it from the history entry with a
  replacing navigation, and runs the import through the same API, showing
  progress and, on failure, the error with a retry action. The share link is
  never placed in the link field.

Alternative: calling the import API from the shared page directly (rejected:
the draft context and sync status are only available inside the signed-in
app); a dedicated `/import` route (implemented first and dropped with the
split button: `/new` can run the import itself).

## Risks / Trade-offs

- [Sites block server requests or change their markup] → Clear `fetch-failed` or
  `unsupported` messages; JSON-LD is a stable, SEO-driven format, so breakage is
  rarer than with HTML scraping.
- [Ingredient parsing misreads unusual formats] → Fallback keeps the full text
  as name; the user reviews everything before saving.
- [SSRF bypass through uncommon address notations or IPv6 forms] → Check the
  resolved socket address rather than the hostname, include IPv4-mapped IPv6 in
  the block list, and cover these cases with unit tests.
- [In-memory rate limit resets on restart and is per process] → Acceptable for
  a single container; revisit with multiple replicas.
- [Copyright of imported content] → Imports are private to the user and keep the
  source link; shared imported recipes are the user's responsibility, as with
  manually entered recipes.
- [Large base64 responses on slow connections] → Image capped at 10 MB; progress
  state is shown while importing.

## Migration Plan

No database migration. Deploy as a normal release; rollback by deploying the
previous image. `undici` and `htmlparser2` become direct dependencies.

## Open Questions

- Exact rate-limit numbers and timeouts can be tuned after first use without
  changing behavior.
