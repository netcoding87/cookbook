# Tasks

## 1. Build-Time Transparency Assets

- [ ] 1.1 Add generation for the dated `feat`/`fix` changelog and build version metadata; add focused tests for commit filtering, date grouping, and missing metadata.
- [ ] 1.2 Generate a CycloneDX SBOM from the locked dependency graph as a separate static asset; verify the generated inventory includes transitive components and license metadata where available.
- [ ] 1.3 Update the publishing workflow to provide full Git history and build metadata, and generate the transparency assets for production builds; verify a production build produces all expected assets.
- [ ] 1.4 Document the generated version metadata and transparency assets in the README; verify documented build commands match the package scripts.

## 2. Signed-In About Page

- [ ] 2.1 Add the signed-in About route and avatar-menu entry, with a route heading and sections for version and changelog; add focused tests for menu navigation and displayed release information.
- [ ] 2.2 Load and display the CycloneDX inventory on the About page, including explicit unavailable and empty states; add focused tests for successful rendering and asset-load failure.

## 3. Integration Verification

- [ ] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; verify the generated changelog, version metadata, and SBOM are available in the production build.
