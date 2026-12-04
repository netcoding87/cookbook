# Design

## Context

The production Compose file builds the app from the repository. The local
override disables the app by default via a profile, while PostgreSQL and
ElectricSQL support host-side development. The app image runs database
migrations before starting the server.

## Goals / Non-Goals

**Goals:**

- Publish an image that production Compose can pull and run.
- Preserve the local source-build path and existing production service
  boundaries.
- Make the external webhook and image-pull prerequisites explicit.

**Non-Goals:**

- Sending a webhook from GitHub Actions or managing Dokploy and Docker Hub
  settings in the repository.
- Changing database migrations, application APIs, or runtime credentials.

## Decisions

1. A GitHub Actions workflow runs on pushes to `master`, builds the existing
   Dockerfile for `linux/amd64`, and pushes `netcoding87/cookbook:latest` to
   Docker Hub using `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` secrets. Use
   maintained official actions and minimal workflow permissions. A separate
   registry or CI system would diverge from the requested publication flow.
2. Production Compose references that same image instead of building it. The
   local override adds the build context and a build pull policy for the
   optional app profile, so local source changes are built rather than silently
   replaced by a registry pull. Host-side Vite remains the default. Keeping a
   production build context would allow a deployment to rebuild instead of
   using the published artifact.
3. Configure Docker Hub to notify Dokploy externally after an image push.
   Document the need to verify webhook compatibility, delivery, registry
   access, and that Dokploy actually pulls the new image before recreating the
   app. A successful image push alone is not proof of deployment. GitHub
   Actions does not hold or call a Dokploy webhook URL.
4. Keep ElectricSQL private, the standalone PostgreSQL connection, existing
   authentication and SMTP settings, and app routing on port 3000 unchanged.
   Provide registry pull credentials in Dokploy if the image is private.

## Risks / Trade-offs

- `latest` is mutable and does not identify a release: record the previous
  image digest before deployment and retain access to it for rollback.
- A webhook can fail or arrive before Dokploy is configured: check delivery
  and deployment results separately; allow an operator to pull and redeploy
  manually.
- Container startup applies migrations: back up PostgreSQL before rollout;
  rolling back an image does not automatically reverse database migrations.
- A local Compose invocation that excludes the override uses the production
  image: document the distinct production and local commands.

## Migration Plan

1. Create the Docker Hub repository, configure GitHub Actions secrets, and publish
   the first image before deploying the Compose change.
2. Configure Dokploy registry access if needed, the image-pull/redeploy behavior,
   and the Docker Hub webhook. Verify delivery and a complete deployment in the
   target environment.
3. If necessary, deploy a previously recorded image digest and restore data from
   backup only according to the migration's recovery requirements.
