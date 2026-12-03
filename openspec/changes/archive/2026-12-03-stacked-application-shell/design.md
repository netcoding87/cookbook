# Design

## Context

The shared signed-in component owns the persistent header and wraps the
verified-session routes. The shell uses Tailwind CSS's taupe palette, a 64px
header row with a subtle bottom border, and a main content panel overlapping
the lower edge. Gloria Hallelujah is used for the Cookbook wordmark.

## Goals / Non-Goals

**Goals:**

- Reproduce the stacked route heading and overlapping content panel within the
  existing Chakra UI v3 application.
- Keep the Cookbook title as the only home link in the header.
- Match the reference shell colors, header spacing, and bottom border.
- Bundle the wordmark font locally instead of relying on a runtime font CDN.
- Preserve the existing theme selector, avatar menu, sign-out flow, and
  verified-session content gating.

**Non-Goals:**

- Adding notifications, placeholder application sections, or new routes.
- Changing recipe, account, or appearance behavior.
- Replacing the existing account menu or session lifecycle.

## Decisions

Define Tailwind CSS's taupe palette as Chakra UI taupe tokens and alias the
gray scale to them so existing gray-based styles retain their colors. Use
taupe.800 for the header, taupe.100 for the light page background, and
taupe.900 in dark mode. Keep a theme-aware panel with a negative top margin.
Derive the heading from the current route; the recipe-list route uses
"Rezepte".

Keep the Cookbook brand as a link to the recipe list. Do not display primary
route links in the header. Retain the appearance selector and avatar menu on
all screen sizes so existing theme and account actions remain available.

Match the reference's max-width 7xl container. The header row is 16 spacing
units tall, with base horizontal padding of 4 and no inner padding from the
small breakpoint upward; the outer container supplies 6/8 padding at those
breakpoints. Use a white/10 bottom border. Load the Latin 400 subset of Gloria
Hallelujah through Fontsource and apply it to the Cookbook wordmark.

## Risks / Trade-offs

- Route pages have responsive containers of their own. Set them to the full
  panel width and move the reference's shared padding to the panel so no page
  retains a narrower nested max-width.
- The header still contains compact controls on small screens. Keep the
  wordmark and existing account controls usable without horizontal overflow.
