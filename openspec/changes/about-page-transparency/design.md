# Design

## Context

The application is built with Vite and published from GitHub Actions as a Docker image. The repository has a `package-lock.json`, Conventional Commit history, and a signed-in route shell with an avatar menu. See `proposal.md` for motivation and `specs/` for the observable behavior.

## Goals / Non-Goals

**Goals:**

- Generate release metadata and transparency data from the exact source used to build the deployed image.
- Keep the inventory out of the main JavaScript bundle and avoid database changes.
- Preserve the existing verified-session boundary for the new page.

**Non-Goals:**

- Introduce SemVer releases, release tags, or a manually maintained changelog.
- Include user-created recipe or account changes in the changelog.
- Provide dependency vulnerability scanning or license compliance decisions.

## Decisions

- Generate the build date and short commit SHA in GitHub Actions and pass them into the Vite build. Use `dev` when no deployed build metadata is available.
- Generate the changelog from the full Git history available to the build. Include Conventional Commit `feat` and `fix` entries, preserve their commit subjects, and group them by commit date. Configure checkout to include the full history so the result is not limited to the latest commit.
- Generate a CycloneDX SBOM from the locked npm dependency graph as part of the production build. Keep the complete generated SBOM as a static JSON asset; load and present its component names, versions, and available license information on the About page rather than embedding it in the main application bundle.
- Present version information, changelog, and the dependency inventory as sections on one signed-in About page. This avoids separate navigation items while keeping the full inventory available on demand.
- Generate the same assets for local production builds. If build metadata or an asset is unavailable in development, show an explicit development or unavailable state rather than fabricate release data.

## Risks / Trade-offs

- [Non-Conventional or non-`feat`/`fix` commits are absent from the user changelog] → Keep the filter aligned with the agreed focus on functionality changes and document the expected Conventional Commit types.
- [The full SBOM can be large or slow to load] → Keep it as a separate static asset and load it only on the About page.
- [A shallow checkout can omit historical entries] → Fetch full Git history in the publishing workflow.
- [Build metadata can be missing in local environments] → Use the explicit `dev` label and report missing generated assets visibly.

## Migration Plan

No database migration is required. Add generation to the image build and deploy the resulting image through the existing publishing flow. Roll back by redeploying the prior application image if the About page or generated assets cause a deployment issue.
