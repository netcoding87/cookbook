# Tasks

## 1. Dependencies and icon assets

- [x] 1.1 Create a feature branch, add `@vite-pwa/tanstack` and
      `@vite-pwa/assets-generator` as dev dependencies, and verify
      `npm install` succeeds and the installed Nitro nightly satisfies the
      plugin's `3.0.261103-rc`+ requirement.
- [x] 1.2 Add a `generate:pwa-assets` npm script that generates the icon set
      (favicon, apple-touch-icon, 192/512 px standard and maskable PNGs) from
      `public/cookbook.svg` with an opaque brand background, commit the
      generated files under `public/`, and verify the maskable icons keep the
      mark inside the safe zone by visual check.

## 2. PWA plugin and manifest

- [x] 2.1 Add `TanStackNitroPWAPlugin` to `vite.config.ts` with
      `strategies: 'build-sw'`, `registerType: 'autoUpdate'`, no
      `navigateFallback`, no runtime caching rules, and `devOptions`
      disabled; configure the manifest (name/short_name "Cookbook",
      `display: 'standalone'`, `start_url: '/'`, `lang: 'de'`, terracotta
      `#ca6041` theme color, icon entries incl. maskable). Verify
      `npm run build` emits the manifest and the generated service worker.
- [x] 2.2 Register the service worker via the plugin's virtual register
      module in the client entry path so registration happens only in
      production builds, and verify `npm run dev` runs without a service
      worker being registered.
- [x] 2.3 Add a focused test asserting the built service worker precaches
      only static assets and contains no runtime caching or fallback for
      `/api/`, the ElectricSQL sync path, or `/share/`, and verify it fails
      when a `navigateFallback` is configured.

## 3. Document head for installation

- [x] 3.1 Extend the head in `src/routes/__root.tsx` with the
      `apple-touch-icon` link and `theme-color` meta while keeping the
      existing SVG favicon, and verify via the built HTML that manifest link,
      apple-touch-icon, and theme-color are present.

## 4. Integration verification and documentation

- [x] 4.1 Run `npm run test`, `npm run typecheck`, `npm run lint`,
      `npm run format`, and `npm run build` and verify all pass.
- [x] 4.2 Serve the production build locally, verify with a Lighthouse/
      browser installability check that the app is installable, that the
      service worker serves precached static assets on reload, and that
      responses for `/api/*` and `/share/*` are not stored in Cache Storage.
- [x] 4.3 Update `README.md` (and `AGENTS.md` if conventions change) with a
      short PWA section covering installation on Android/iOS and the
      `generate:pwa-assets` script, and verify the documented commands run as
      written.

## Workflow follow-up

- Wait for the user's review and explicit approval before committing.
- Archive the change after approval.
