# Design

## Context

See proposal.md - Why. The About page currently renders only build-time static
assets from `public/about/` (`version.json`, `changelog.json`, `sbom.json`).
The recognition model is runtime configuration (`RECIPE_VISION_MODEL`) of the
separately deployed container, so it cannot be baked into those assets.

`readRecognitionConfig()` already decides whether photo recognition is
configured (valid `http(s)` base URL and a model). The existing
`getPhotoImportAvailability` server function, used by the `/new` route loader,
deliberately returns only `{ photoImportEnabled }` and performs no session
check, which is acceptable for a boolean but not for configuration values.

## Goals / Non-Goals

**Goals:**

- Deliver the model identifier to signed-in users only, at runtime.
- Reuse the existing configuration reader so "configured" means the same thing
  for photo import and the About page.

**Non-Goals:**

- Showing the model in the photo import dialog or anywhere else.
- Exposing the base URL, provider, API key or daily limit.
- Changing the `/new` availability check.

## Decisions

### Separate authenticated API route for About runtime information

Add a GET API route `/api/about` (`src/routes/api.about.ts`) returning
`{ recognitionModel: string | null }`. Like the other authenticated APIs, it
resolves the session with `getRecipeSession` and answers requests without a
session with 401. The model is taken from
`readRecognitionConfig()?.model`, so a model without a valid base URL yields
`null`. A pure helper in the recognition config module maps config to this
shape and is unit-tested like `photoImportAvailability`.

The response must not be cached by browsers or intermediaries
(`Cache-Control: no-store`), consistent with other authenticated responses.

Alternative considered: a TanStack Start server function. Rejected in favor
of the API route pattern every other authenticated endpoint uses.

Alternative considered: extend `getPhotoImportAvailability` with the model.
Rejected because that function is unauthenticated and its contract ("never its
settings") is relied upon by the `/new` loader; widening it would leak the
model to unauthenticated callers and blur two concerns.

Alternative considered: write the model into `version.json` at build time.
Rejected because the image is built once and configured at deploy time.

### Load together with the static About data

`loadAboutData` fetches the runtime information in the same `Promise.all` as
`version.json` and `changelog.json`. A failure goes through the existing
page-level `ErrorState` with "Erneut versuchen". Omitting the entry on failure
was rejected because it would be indistinguishable from "not configured".

### Presentation

The entry is another label/value row in the "Version" section after "Commit",
labelled "Fotoerkennung", using the same `Flex`/`Text` pattern as the other
rows. It is rendered only when `recognitionModel` is non-null. The value is
rendered as plain text.

## Risks / Trade-offs

- [The About page now depends on a server round trip and a valid session] ->
  The page is already behind the signed-in shell; failures reuse the existing
  retry path.
- [A model identifier could hint at the provider, e.g. `anthropic/...` via
  OpenRouter] -> Accepted by the user; the operator controls the identifier
  and no address or credential is exposed.
