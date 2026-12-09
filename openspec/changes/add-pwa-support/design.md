# Design

## Context

See proposal.md — Why. The app is a TanStack Start SSR application built with
Vite 8 and Nitro v3 (nightly `3.0.1-20261125`, newer than the `3.0.261103-rc`
baseline required by the PWA tooling). The document head is composed in
`src/routes/__root.tsx` via `HeadContent`. Static assets live in `public/`,
with `public/cookbook.svg` as the only brand mark. The server entry
(`src/server.ts`) already enforces no-store headers on `/share/*` and the
shared-recipe APIs; recipe synchronization goes through authenticated
ElectricSQL shape endpoints that must never be cached.

## Goals / Non-Goals

**Goals:**

- Installability on Android and iOS with standalone display and proper icons.
- An auto-updating service worker limited to precaching static build assets.
- Service worker configuration that provably never caches `/api/*`,
  synchronization, or `/share/*` responses.

**Non-Goals:**

- Offline access to recipes or shared recipes (requires authenticated sync and
  violates the no-store constraints).
- Route prerendering for offline entry points. The app is auth-gated and
  dynamic; without prerendered HTML the SW precache contains no navigations,
  which is acceptable for the online-only scope.
- Push notifications, background sync, or install promotion UI.

## Decisions

### 1. `@vite-pwa/tanstack` with `TanStackNitroPWAPlugin`

Use the official Vite PWA integration for TanStack Start on Nitro v3
(`strategies: 'build-sw'` via `generateSW`, `registerType: 'autoUpdate'`).

- Why: it is the established ecosystem standard, hooks into the Nitro build
  lifecycle for a correct precache manifest, and avoids a custom service
  worker build.
- Alternative — plain `vite-plugin-pwa`: not wired into the Nitro build; the
  TanStack package exists precisely to close that gap.
- Alternative — hand-written service worker: custom infrastructure the
  project conventions discourage.

### 2. `generateSW` with an explicit allowlist, no `navigateFallback`

Let Workbox generate the service worker. Precache only the static build
assets the plugin collects. Do not configure `navigateFallback` and add no
runtime caching rules, so every navigation, API call, sync request, and
shared-recipe request goes straight to the network and nothing beyond the
precache is ever stored.

- Why: the safest way to satisfy the caching-boundaries requirement is to not
  intercept dynamic requests at all; precached static assets are fingerprinted
  and public.
- Alternative — `injectManifest` with custom routing code: more control but
  more custom code to keep correct; not needed for the online-only scope.
- Alternative — runtime caching with deny rules for `/api/*` and `/share/*`:
  a blocklist can silently miss new endpoints; an empty runtime config cannot.

### 3. Icon generation with `@vite-pwa/assets-generator`

Generate the icon set (favicon, `apple-touch-icon`, 192/512 px standard and
maskable PNGs) from `public/cookbook.svg` using the companion
`@vite-pwa/assets-generator` preset, committed to `public/` via an npm script
(`generate:pwa-assets`), not regenerated on every build.

- Why: single source of truth, reproducible, no manual image editing; maskable
  variants get the required safe-zone padding automatically.
- Alternative — a custom sharp script (as for about-assets): would duplicate
  what the generator already does.
- Note: maskable icons need an opaque background; use the terracotta brand
  color (`#ca6041`, `colors.terracotta.500` in `src/theme.ts`) or white,
  decided during generation by visual check.

### 4. Manifest values

`name`/`short_name` "Cookbook", `display: 'standalone'`, `start_url: '/'`,
`lang: 'de'`, `theme_color`/`background_color` aligned with the light theme
(background white, theme color terracotta `#ca6041`). The manifest is emitted
by the plugin; `__root.tsx` adds the `apple-touch-icon` link and
`theme-color` meta. Manifest requests are public and cacheable; they contain
no user data.

### 5. Service worker scope and dev behavior

Register the service worker only in production builds (`devOptions` disabled)
to avoid interfering with Vite dev and Vitest. Registration uses the plugin's
virtual module with `registerType: 'autoUpdate'`, so `workbox.skipWaiting` and
`clientsClaim` roll out new versions automatically — matching the existing
"deploy on push to master" flow without a user-facing update prompt.

## Risks / Trade-offs

- [Nitro nightly moves ahead of the plugin's tested range] → Pin check during
  implementation: run a production build and verify the generated precache
  manifest; the plugin requires `3.0.261103-rc`+ which the current nightly
  satisfies.
- [Stale app shell after deploy: autoUpdate activates the new SW only on the
  next navigation/reopen] → Acceptable; assets are fingerprinted so a stale
  shell still loads consistent assets, and the next reopen updates.
- [An aggressive future runtime-caching change could cache private data] →
  The spec's caching-boundaries requirement plus a focused test asserting the
  generated SW contains no runtime caching for `/api/`, sync, and `/share/`
  guard against regressions.
- [iOS splash screens not generated] → Out of scope; iOS falls back to a
  plain launch screen. Can be added later via the assets generator.

## Migration Plan

1. Ship as a normal image deploy; no data or schema changes.
2. Rollback: deploying a previous image serves the old assets. If the service
   worker itself must be removed, a follow-up deploy with the plugin's
   `selfDestroying` option unregisters it on clients.

## Open Questions

- Exact maskable icon background (terracotta vs. white) — visual decision at
  generation time, no spec or task impact.
