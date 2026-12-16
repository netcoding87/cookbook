# Proposal

## Why

Several pages and sections show plain text such as "Rezept wird geladen …"
while they wait for data, while other places already use a spinner. The
recipe overview shows its toolbar with a bare text line below it during the
first synchronization of a session. These states look unfinished, are
inconsistent with each other, and cause layout jumps when the content
arrives.

## What Changes

- The recipe overview shows placeholder tiles (skeletons) in the shape of
  recipe tiles during the session's first synchronization, below the
  unchanged toolbar, instead of the "Rezepte werden geladen …" text.
- Page-level waits show the shared centered spinner instead of text: the
  recipe editor while loading a recipe, the recipe reading view when opened
  before the first synchronization, the shared recipe page, and the about
  page while loading its transparency data.
- Section-level waits inside an already displayed page show a small inline
  spinner next to their status text: the dependency inventory on the about
  page.
- The lazily loaded preparation editor shows a placeholder block of the
  editor's size instead of a text line, so the form does not shift when the
  editor appears.
- The shared spinner component moves out of the auth folder, becomes usable
  on public pages, and accepts a specific accessible label.
- Button loading states, which already follow the `loading`/`loadingText`
  convention, stay unchanged.

## Capabilities

### New Capabilities

- `loading-presentation`: how pages, sections, and lazily loaded fields
  present that they are waiting for content, including accessibility.

### Modified Capabilities

- `recipe-management`: the overview presents placeholder tiles while its
  recipes load for the first time in a session.

## Impact

- `src/components/auth/Loading.tsx` moves to `src/components/Loading.tsx`
  with an optional `label`; all imports are updated.
- New recipe tile skeleton used by `RecipesPage`.
- `RecipeEditorPage`, `RecipeViewPage`, `SharedRecipePage`, `AboutPage`,
  `PreparationEditor` switch from text to spinner or skeleton.
- Tests asserting the old loading texts are updated to the accessible
  status labels.
- No API, data, or dependency changes; Chakra UI already provides `Spinner`
  and `Skeleton`.
