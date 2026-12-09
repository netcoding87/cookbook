# Design

## Context

See `proposal.md` for the motivation and
`specs/recipe-management/spec.md` for the behavior contract. The recipe list
already keeps its selected sort in local component state and applies it with a
comparator before rendering. Category values are stored as IDs and mapped to
display names through the existing recipe category options. Difficulty values
have a fixed Easy, Medium, Hard order.

## Goals / Non-Goals

**Goals:**

- Extend the existing sort menu and comparator without changing how recipes
  are stored or synchronized.
- Keep missing category and difficulty values at the end in both directions.
- Keep ordering deterministic by using title ascending as a secondary sort.

**Non-Goals:**

- Persist sort selections across visits or sessions.
- Change filters, recipe data, APIs, synchronization, or the sort control's
  interaction pattern.

## Decisions

- Add the four category and difficulty directions to the existing radio menu.
  This preserves the current single-selection interaction and keeps the sort
  control in its established location. Separate controls would add UI without
  improving the requested behavior.
- Compare categories by their displayed names from the existing category
  options, not by stored IDs. IDs do not represent alphabetical order.
- Compare difficulty using the domain order Easy, Medium, Hard; descending
  reverses that order. Alphabetically sorting difficulty labels would not
  represent increasing difficulty.
- Keep missing values after values that are present regardless of direction,
  matching the existing treatment of unrated recipes. For equal category or
  difficulty values, compare titles ascending, consistent with the rating
  comparator's tie-break behavior.
- Keep title ascending as the default. No persistence or data migration is
  needed because sort selection remains local to the mounted recipe list.

## Risks / Trade-offs

- Sorting category IDs directly would produce an order unrelated to the
  displayed names. Resolve each category to its existing display name before
  comparing it.
- Reversing the entire comparator for descending order could move missing
  values to the beginning. Handle missing values independently of direction.

## Migration Plan

No migration or rollout step is required. The change is confined to the
client-side recipe list and its focused tests; reverting it does not affect
stored recipes.
