# Tasks

## 1. Image publication

- [x] 1.1 Add a GitHub Actions workflow for pushes to `master` that builds the existing Dockerfile for `linux/amd64` and pushes `netcoding87/cookbook:latest` using Docker Hub secrets; validate the workflow syntax and inspect its trigger, permissions, image tag, and failure handling.
- [x] 1.2 Document the required GitHub secrets, Docker Hub repository, platform, image tag, and publication trigger in the README; verify the documented names match the workflow.

## 2. Separate application deployment

- [x] 2.1 Remove the app service from production and local Compose; verify the resolved configurations contain only the intended supporting services.
- [x] 2.2 Document the separate Dokploy image deployment, app environment, private ElectricSQL connectivity, local Vite workflow, registry access, webhook, backup, and rollback; verify settings against the configuration.

## 3. Integration verification

- [x] 3.1 Validate the workflow and both Compose configurations without exposing credentials, and build the application image locally where Docker is available; record any checks blocked by the environment.
- [x] 3.2 Verify a real image publication, webhook delivery, image pull, and Dokploy rollout only when the required external services and authorization are available; otherwise explicitly report that end-to-end deployment remains unverified.
