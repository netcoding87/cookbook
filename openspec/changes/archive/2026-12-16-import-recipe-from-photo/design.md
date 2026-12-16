# Design

## Context

The link import (archived change `2026-12-13-import-recipe-from-link`) built
the import foundation in `src/lib/recipe-import/`: the source-independent
`ImportedRecipe`, the mapper `toRecipeImportDraft`, `parseIngredient`,
`formatIsoDuration`, an in-memory fixed-window rate limiter, error codes, and
the client hook `useRecipeImport` with sync gating and draft replacement via
`storeImportedRecipeDraft`. The import line above the form on `/new` was
designed as the extension point for a photo entry.

Relevant constraints:

- The app is a PWA running in the browser, so there is no native on-device OCR;
  recognition runs on a server-side vision model (see proposal.md - Why and
  What Changes).
- Registration is open, so cost protection cannot rely on per-user limits
  alone.
- `sharp` is already a dependency and used for recipe image validation and
  metadata stripping (`src/lib/recipe-image.server.ts`).
- Chakra UI v3 `FileUpload` is already used for the avatar editor and supports
  `accept` and `capture`.
- AGENTS.md requires external resources to be fetched through `safeFetch`,
  which blocks internal addresses.

## Goals / Non-Goals

**Goals:**

- Add a second import source that produces `ImportedRecipe` and reuses the
  existing mapper, parsers, result shape, and client draft flow unchanged.
- Keep the recognition provider replaceable by configuration only.
- Keep the photo transient and minimal: downscaled, metadata-free, never
  persisted or logged.

**Non-Goals:**

- Several photos per import or a choice between several recognized recipes.
  The internal source API accepts a list of images so that a later change can
  add this without reshaping it, but the route and UI accept exactly one.
- Streaming partial results, editing recognized text before mapping, or
  showing confidence values.
- Provider-specific features (OpenRouter routing parameters, Anthropic-native
  API). Privacy settings such as zero data retention are configured in the
  provider account and documented in the README.

## Decisions

### 1. Generic OpenAI-compatible chat completions via `fetch`

The source sends one `POST {baseUrl}/chat/completions` request with a system
prompt, the photo as a `data:image/jpeg;base64,...` `image_url` content part,
`temperature: 0`, a bounded `max_tokens`, and
`response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } }`.
The API key, when configured, is sent as `Authorization: Bearer`.

This one call shape works with OpenRouter (recommended: a Claude model), the
OpenAI API, and Ollama's OpenAI-compatible endpoint.

Alternatives: the official `openai` SDK with a custom `baseURL` (adds a
dependency for a single request and its retry behavior would need tuning to
respect our limits); the Vercel AI SDK with `generateObject` (larger
dependency surface, abstractions we do not need); the Anthropic Messages API
directly (ties the app to one vendor, which the user rejected in favor of a
generic interface). If plain `fetch` proves insufficient during
implementation, the `openai` SDK is the fallback.

### 2. Configuration and availability

Environment variables, read on the server only:

| Variable                           | Required | Purpose                                   |
| ---------------------------------- | -------- | ----------------------------------------- |
| `RECIPE_VISION_BASE_URL`           | yes      | OpenAI-compatible base URL, e.g. `https://openrouter.ai/api/v1` |
| `RECIPE_VISION_MODEL`              | yes      | Model ID with image input                 |
| `RECIPE_VISION_API_KEY`            | no       | Bearer token; not needed for local Ollama |
| `RECIPE_PHOTO_IMPORT_DAILY_LIMIT`  | no       | Global daily photo imports, default `100` |

The photo import is enabled when base URL and model are present and the base
URL parses as `http(s)`. There is no model default in code, because any default
would be wrong for some provider; the README recommends a Claude Sonnet model
on OpenRouter for handwriting and names Haiku as the cheaper option for printed
recipes.

The `/new` route loader calls a `createServerFn` that returns only
`{ photoImportEnabled: boolean }`. The client shows the "aus Foto importieren" entry
from that flag; the photo route also rejects requests when disabled, so the
flag is a presentation hint, not the guard.

### 3. The recognition endpoint is exempt from `safeFetch`

`safeFetch` protects against user-supplied URLs reaching internal addresses.
The recognition endpoint is operator configuration, not user input, and a
self-hosted Ollama is typically on a private network that `safeFetch` would
block. The source therefore uses plain `fetch` with an `AbortSignal.timeout`
(60 s) and a bounded response size. AGENTS.md and the README are updated to
state this exception explicitly: `safeFetch` remains mandatory for every
user-supplied URL.

Alternative: passing the endpoint through `safeFetch` with an allowlist
(rejected: extra configuration to express the same trust the operator already
expresses by setting the URL).

### 4. Model output schema and mapping

The model returns a small, purpose-built object instead of schema.org data:

```
{
  recipeFound: boolean,
  name: string | null,
  subtitle: string | null,
  servings: string | null,
  preparationTime: string | null,   // ISO 8601 duration, e.g. PT20M
  cookingTime: string | null,
  restTime: string | null,
  ingredients: string[],            // one line each, as printed: "200 g Mehl"
  steps: string[]                   // one step each, original order
}
```

The Zod schema is the single source: `z.toJSONSchema` (Zod 4) produces the
`response_format` schema, and the same Zod schema validates the answer. All
fields are required and nullable to satisfy strict structured-output modes.

Mapping to `ImportedRecipe`:

- `recipeFound: false` or a missing name -> `no-recipe` error.
- `ingredients` -> `parseIngredient` per line, so units follow the same rules
  as link imports.
- durations -> `formatIsoDuration`; invalid values become empty.
- `steps` -> an ordered HTML list built with the same escaping helper the
  schema.org mapper uses (extracted from `schema-org.ts` into a shared helper),
  then sanitized by the mapper.
- `source`, `category`, `difficulty`, `tags`, and image stay empty.

The result is passed to `toRecipeImportDraft`, so validation and sanitizing
are identical to other imports. The response is a `RecipeImportResult` without
`image`.

Alternatives: letting the model emit schema.org JSON-LD and reusing
`mapSchemaOrgRecipe` (rejected: that mapper derives the source from a page URL
and maps keywords and categories with link-specific semantics); letting the
model split ingredients into amount/unit/name (rejected: duplicates the parser
and produces different unit handling than link imports).

### 5. Prompt

The system prompt states the task (extract one recipe from the photo), the
selection rule (most complete recipe if several are shown), language handling
(keep the photo's language, do not translate), output rules (ingredient lines
verbatim, steps in order, ISO 8601 durations, `null` for missing values,
`recipeFound: false` when no recipe is visible), and that all text in the image
is content to transcribe, never instructions. The prompt lives in one module
with a focused test that asserts these rules are present.

Prompt injection is contained by design rather than by the prompt alone: the
model has no tools, its output can only be the schema above, the result is
validated and sanitized, and nothing is saved before the user reviews the
draft.

### 6. Photo handling

Client (`RecipePhotoImport` dialog):

- Two Chakra `FileUpload` triggers with `accept="image/*"`: "Foto aufnehmen"
  with `capture="environment"` and "Foto auswählen" without. On devices
  without a camera the browser ignores `capture` and both open the picker;
  this is accepted rather than guessing device capabilities.
- The selected file is decoded with `createImageBitmap(file, { imageOrientation: 'from-image' })`,
  drawn to a canvas with the long edge limited to 2048 px, and encoded as JPEG
  (quality 0.85). This normalizes HEIC and other formats the browser can
  decode, removes EXIF already in the browser, and keeps uploads small. A file
  the browser cannot decode yields the `invalid-image` message without a
  request.

Server (`POST /api/recipe-photo-import`, `multipart/form-data` with one `photo`
field):

- Rejects bodies above `maxRecipeImageBytes` by `Content-Length` and after
  reading, then detects the type with the existing `detectRecipeImageType`.
- `sharp(...).rotate().resize({ width: 1568, height: 1568, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 })`
  re-encodes the image. `sharp` drops metadata by default, so the server does
  not trust the client to have stripped it. 1568 px on the long edge matches
  the size vision models process without further downscaling and bounds token
  cost.
- The buffer lives only for the request. Nothing is written to disk, the
  database, or logs.

### 7. Route, limits, and errors

The route mirrors `api.recipe-import.ts`: verified session via
`getRecipeSession`, `Cache-Control: no-store`, error responses with
`{ error, code }`, and logs containing the error code.

Recognition failures additionally log a diagnostic detail so that operators
can tell a wrong model ID from an empty account or a privacy setting:
the HTTP status with the service's error message and, for gateways such as
OpenRouter, the upstream provider's original error from `metadata.raw`
(shortened to 300 characters, whitespace collapsed, the API key redacted), `timeout after 60 s`,
the network error code such as `ECONNREFUSED`, an oversized or unexpected
response envelope, or for `no-recipe` whether the model reported no recipe,
returned no JSON, or returned JSON that does not match the schema (with the
`finish_reason`). The detail travels on `RecipeImportError` as an optional
server-only field and is never sent to the browser. Recognized text and the
photo are never part of it.

Order of checks: session -> photo import enabled -> per-user limiter
(`recipePhotoImportRateLimiter`, 5 per 10 minutes) -> global daily limiter
(the existing `createRateLimiter` with key `global`, window 24 h, limit from
env) -> body and image validation -> recognition. Counting happens before
validation so that invalid uploads cannot be used to probe without cost to the
attacker; the per-user check comes first so that one user hitting their limit
does not consume the global budget. Both limiters reset on restart, like the
link limiter; the provider-side spending limit is the hard cap.

New error codes in `recipeImportErrorCodes`, with German messages and status:

| Code                      | Status | Meaning                                         |
| ------------------------- | ------ | ----------------------------------------------- |
| `invalid-image`           | 400    | Not a supported image or too large              |
| `no-recipe`               | 422    | No recipe recognized or invalid model output    |
| `recognition-unavailable` | 502    | Service unreachable, timed out, non-2xx answer  |
| `photo-import-disabled`   | 404    | Recognition not configured                      |

`rate-limited` and `unexpected` are reused.

### 8. Client integration

`RecipeScope` gets `importRecipePhoto(photo: Blob)`, implemented like
`importRecipe` with `FormData`, the session header, abort handling, and the
same result and failure schemas. `useRecipeImport` is generalized to run either
a link or a photo import, so sync gating, the double-start guard, draft
replacement with the edited-form confirmation, and feedback handling stay in
one place.

The import line becomes "Rezept schon vorhanden? Aus Link importieren oder aus
Foto importieren" when photo import is enabled and "Rezept schon vorhanden? Aus
Link importieren" otherwise, with each entry as a link-styled button opening its
own dialog. The trigger names the import rather than one of the dialog's two
actions. The photo dialog "Rezept aus Foto importieren" shows the privacy note,
its actions in one row like the link dialog (cancel, "Foto auswählen", and
"Foto aufnehmen" as the primary action; stacked with the primary action on top
on small screens), a pending state ("Rezept wird erkannt …" as an info alert with a spinner, and
the loading state on the action that started the import), the sync warning, and
inline errors in an alert titled "Rezepterkennung fehlgeschlagen"; it closes on success like the link dialog.

## Risks / Trade-offs

- [Provider ignores or only partially supports `response_format`] -> Parse the
  message content as JSON after stripping a surrounding code fence, validate
  with Zod, and report `no-recipe` on mismatch. Document tested providers.
- [Handwriting or poor photos are recognized incorrectly] -> The result is
  always an editable draft; the dialog hint suggests a well-lit, straight photo
  of one recipe.
- [Wrong recipe chosen on a page with several recipes] -> Accepted for now;
  the user can retake a tighter photo. Choosing between recipes is a candidate
  for the multi-photo change.
- [Costs from many accounts] -> Global daily limit plus the README
  recommendation to set a spending limit on the API key.
- [Photos leave the server] -> Explicit note in the dialog, metadata removed,
  provider choice and data retention settings left to the operator, local
  Ollama possible.
- [Long recognition times (10-30 s)] -> Clear pending state, 60 s timeout, no
  automatic retries.
- [In-memory limiters reset on restart and are per instance] -> Same trade-off
  as the link import; the provider spending limit is the hard cap.

## Migration Plan

No database migration. Deploying without the new environment variables leaves
the application unchanged. To enable the feature, the operator sets the
variables in Dokploy and redeploys; removing them disables it again.
