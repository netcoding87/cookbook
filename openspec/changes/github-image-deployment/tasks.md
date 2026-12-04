# Tasks

## 1. Image publication

- [ ] 1.1 Add a GitHub Actions workflow for pushes to `master` that builds the existing Dockerfile for `linux/amd64` and pushes `netcoding87/cookbook:latest` using Docker Hub secrets; validate the workflow syntax and inspect its trigger, permissions, image tag, and failure handling.
- [ ] 1.2 Document the required GitHub secrets, Docker Hub repository, platform, image tag, and publication trigger in the README; verify the documented names match the workflow.

## 2. Compose deployment

- [ ] 2.1 Switch production Compose to the published app image and add local override settings to build the optional app profile from source; verify both resolved Compose configurations and confirm the default local stack excludes the app.
- [ ] 2.2 Update the README and agent instructions for the production image, local source build, private registry access, externally configured Docker Hub webhook, Dokploy pull and redeployment, migration backup, and rollback; verify commands and settings against the configuration.

## 3. Integration verification

- [ ] 3.1 Validate the workflow and both Compose configurations without exposing credentials, and build the application image locally where Docker is available; record any checks blocked by the environment.
- [ ] 3.2 Verify a real image publication, webhook delivery, image pull, and Dokploy rollout only when the required external services and authorization are available; otherwise explicitly report that end-to-end deployment remains unverified.
