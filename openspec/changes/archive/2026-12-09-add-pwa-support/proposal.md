# Proposal

## Why

The application can currently only be used through a browser tab. On
smartphones there is no installable app experience: the document head provides
only an SVG favicon, and the project has neither a web app manifest nor a
service worker, so browsers do not offer a real "Add to Home Screen"
installation. Installing the app as a PWA gives users a standalone app window,
a proper home-screen icon, and faster repeat loads of static assets.

## What Changes

- Add a web app manifest (name, standalone display, theme colors, maskable
  icons) so the app becomes installable on Android and iOS.
- Generate the full PWA icon set (favicon, apple-touch-icon, 192/512 px and
  maskable icons) from the existing `public/cookbook.svg` source image.
- Register an auto-updating service worker that precaches static build assets
  for faster repeat loads.
- Explicitly exclude authenticated APIs, ElectricSQL synchronization, and
  shared-recipe routes from service worker caching to preserve the existing
  no-store guarantees.
- Add iOS-specific head tags (apple-touch-icon, web app meta) to the root
  route.

Out of scope: offline access to recipe data. Recipes require an authenticated
ElectricSQL sync session and must not be stored by the service worker; the
PWA therefore requires a network connection for content.

## Capabilities

### New Capabilities

- `application-installation`: Installability of the application as a
  progressive web app, covering the web app manifest, the PWA icon set, the
  service worker lifecycle (registration, update, static asset precache), and
  the caching boundaries that keep authenticated and shared content out of the
  service worker cache.

### Modified Capabilities

<!-- No existing requirements change. The no-store guarantees of
     recipe-sharing and recipe-management remain as specified; the new
     capability adds service-worker-specific requirements on top. -->

## Impact

- **Dependencies**: new dev dependency `@vite-pwa/tanstack` (official Vite PWA
  integration for TanStack Start on Nitro v3); optionally
  `@vite-pwa/assets-generator` for the icon set. Requires Nitro v3 RC
  `3.0.261103-rc` or newer — the installed nightly (`3.0.1-20261125`) already
  satisfies this.
- **Build**: `vite.config.ts` gains the `TanStackNitroPWAPlugin`; the build
  output additionally contains the manifest, icons, and the generated service
  worker. No change to the Docker image publishing workflow.
- **Code**: `src/routes/__root.tsx` head links/meta for manifest and iOS
  icons; new generated icon assets under `public/`.
- **Security**: service worker runtime caching is restricted so `/api/*`,
  ElectricSQL shape responses, and `/share/*` content are never cached,
  consistent with the existing cache-protection requirements.
