# Tasks

## 1. Build-Time Transparency Assets

- [x] 1.1 Add generation for the dated `feat`/`fix` changelog and build version metadata; add focused tests for commit filtering, date grouping, and missing metadata.
- [x] 1.2 Generate a CycloneDX SBOM from the locked dependency graph as a separate static asset; verify the generated inventory includes transitive components and license metadata where available.
- [x] 1.3 Update the publishing workflow to provide full Git history and build metadata, and generate the transparency assets for production builds; verify a production build produces all expected assets.
- [x] 1.4 Document the generated version metadata and transparency assets in the README; verify documented build commands match the package scripts.

## 2. Signed-In About Page

- [x] 2.1 Add the signed-in About route and avatar-menu entry, with a route heading and sections for version and changelog; add focused tests for menu navigation and displayed release information.
- [x] 2.2 Load and display the CycloneDX inventory on the About page, including explicit unavailable and empty states; add focused tests for successful rendering and asset-load failure.
- [x] 2.3 Clarify the full-history changelog scope and refine its visual hierarchy; reduce date font size without changing its color, add a divider and longer muted BOM description, and add focused UI coverage.
- [x] 2.4 Initially show the 10 newest changelog entries and reveal older entries in batches of 10 on request; keep the expanded BOM complete, halve only the spacing above its divider, and add focused tests.

## 3. Integration Verification

- [x] 3.1 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; verify the generated changelog, version metadata, and SBOM are available in the production build.
