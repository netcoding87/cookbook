# Design

## Context

See `proposal.md` for the motivation and `specs/recipe-management/spec.md` for
the behavior contract. The synchronized recipe collection of the verified
session already holds every searched field (title, subtitle, tags,
ingredients) on the client, and `RecipesPage` derives `visibleRecipes` with a
client-side predicate. After `overview-url-state`, applied filters and sort
order come from the overview route's validated search parameters
(`src/lib/recipe-overview-search.ts`), which `RecipesPage` receives as `search`
and changes through `onSearchChange`. The last overview search is remembered in
the session-level `RecipeOverviewSearchContext` provided by `SignedInContent`,
so returning to the overview restores `q` without further work.

## Goals / Non-Goals

**Goals:**

- Instant, offline-tolerant search over the synchronized collection with no
  new server surface.
- A pure, separately tested matching function.
- Reuse the overview URL state for the search term.

**Non-Goals:**

- Ranking, highlighting, fuzzy or typo-tolerant matching, stemming, or phrase
  search with quotes.
- Searching preparation text, sources, amounts, or units.
- Server-side or database full-text search.
- A global search entry point in the application header.

## Decisions

### Client-side matching over the synchronized collection

Add a pure helper in `src/lib/` (for example `recipe-search.ts`) that
normalizes a query into words and tests a recipe against them. `RecipesPage`
adds it as one more condition of the existing `visibleRecipes` predicate, so
search composes with filters and sorting without further plumbing.

- Alternative: a server endpoint or PostgreSQL full-text search. It would add
  an authenticated API, fail during synchronization outages, and duplicate data
  the client already has. Collection sizes for a personal cookbook make a
  linear scan trivially fast.

### Normalization

Normalize both query and recipe text with `toLocaleLowerCase('de')`, Unicode
`NFD` decomposition, and removal of combining marks (`\p{M}`), so "Käse",
"kase", and "KÄSE" compare equal. Split the query on whitespace, drop empty
words, and deduplicate. Each word must be a substring of the concatenated
normalized searchable text (title, subtitle, tags, ingredient names), which
satisfies the "different fields, any order" scenario. The joined text uses a
separator that never occurs in normalized words, preventing matches across
field boundaries.

- Alternative: `Intl.Collator` with `sensitivity: 'base'`. It compares whole
  strings and offers no substring search.
- Not handled: "ß" vs "ss" and "ae" vs "ä" transliterations. They can be added
  to the normalizer later without changing the approach.

### URL parameter `q`

Extend the overview search schema with an optional `q` string: trimmed,
truncated to 100 characters, and omitted when blank (default stripped like the
other parameters). `validateRecipeOverviewSearch` must also return `q`
explicitly (as `undefined` when blank or invalid), because TanStack Router
merges a route's validated search over the raw parent search and an omitted key
would let the raw value through. The input is controlled by local state for responsive
typing; each change writes `q` with `navigate({ search, replace: true })`, so
typing never creates per-keystroke history entries. Local input state resyncs
from the URL when the URL value changes from outside the input (back/forward,
clearing from the no-match state). Writes are not debounced initially; the
filtering itself is synchronous and cheap.

- Alternative: debounced URL writes. Only worthwhile if measurable lag
  appears; it would add timing complexity to tests.

### Toolbar layout

Place a Chakra `InputGroup` with a search icon start element and a clear
`CloseButton` end element (shown only with a term) in the overview toolbar.
The toolbar is a CSS grid with named areas. On `md` and up, search, sort,
filter, and "Rezept anlegen" share one row; on narrow displays the search
field and the compact "Rezept anlegen" button form the first row and sort and
filter the second, keeping the primary actions within reach above the list. The search is not counted in the filter badge because it is
visible in the toolbar.

### No-match state

The existing no-match state becomes "Keine passenden Rezepte gefunden." with a
description that mentions search and filters, and its action
"Suche und Filter zurücksetzen" navigates to the overview with only the sort
order kept.

## Risks / Trade-offs

- [Substring matching yields short-word noise, e.g. "ei" matches "Reis"] →
  Accepted for simplicity; AND-combining multiple words narrows results.
- [Search terms appear in browser history and, on full page loads, server
  access logs] → Same assessment as in `overview-url-state`: no tokens or
  credentials, only the user's own words.
- [Dependency on `overview-url-state`] → Implement that change first; this
  change only extends its schema and navigation helpers.

## Migration Plan

No data migration. Rollback removes the field; URLs carrying `q` then ignore
the parameter as unknown.
