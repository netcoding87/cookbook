# Proposal

## Why

The signed-in application currently has a compact header but does not provide
the stacked heading and overlapping content surface requested for the
Cookbook interface.

## What Changes

- Use Tailwind's taupe palette for the taupe-800 shell and taupe-100 page
  background, with a 64px header row and subtle bottom border.
- Show the current route title above a theme-aware content panel that overlaps
  the heading area; label the home page "Rezepte".
- Bundle Gloria Hallelujah locally for the linked Cookbook wordmark.
- Retain the appearance selector and avatar account menu without primary
  navigation links.
- Preserve the verified-session boundary and existing account actions.

## Capabilities

### Modified Capabilities

- `signed-in-navigation`: Add the stacked shell, reference styling, and
  route-aware heading.

## Impact

- Shared signed-in layout and route page headings.
- Focused signed-in navigation tests.
