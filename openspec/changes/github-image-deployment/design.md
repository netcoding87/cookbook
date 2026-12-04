# Design

## Context

Compose runs ElectricSQL in production and adds PostgreSQL and Mailpit locally.
The application runs with Vite locally and as a separate Docker image in
Dokploy. The app image runs database migrations before starting the server.

## Goals / Non-Goals

**Goals:**

- Publish an image that Dokploy can pull and run as a separate application.
- Keep Compose limited to supporting services and local development on Vite.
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
2. Dokploy runs the published image as a separate application. Neither the
   production Compose file nor the local override defines an app service.
   Local development uses Vite on the host. This keeps the application lifecycle
   independent from the supporting services.
3. Configure Docker Hub to notify Dokploy externally after an image push.
   Document the need to verify webhook compatibility, delivery, registry
   access, and that Dokploy actually pulls the new image before recreating the
   app. A successful image push alone is not proof of deployment. GitHub
   Actions does not hold or call a Dokploy webhook URL.
4. Configure the app's `DATABASE_URL`, `ELECTRIC_URL`, authentication and SMTP
   environment separately from Compose's `COMPOSE_DATABASE_URL`. The app and
   ElectricSQL need a shared private network with a resolvable ElectricSQL
   address; a Compose project network is not automatically shared with the
   separate app. Keep ElectricSQL private and route the public domain only to
   the app on port 3000. Provide registry pull credentials if the image is
   private.

## Risks / Trade-offs

- `latest` is mutable and does not identify a release: record the previous
  image digest before deployment and retain access to it for rollback.
- A webhook can fail or arrive before Dokploy is configured: check delivery
  and deployment results separately; allow an operator to pull and redeploy
  manually.
- Container startup applies migrations: back up PostgreSQL before rollout;
  rolling back an image does not automatically reverse database migrations.
- Separate app and Compose networks can prevent synchronization: document the
  shared private network prerequisite and verify connectivity during deployment.

## Migration Plan

1. Create the Docker Hub repository, configure GitHub Actions secrets, and publish
   the first image before deploying the separate application.
2. Configure Dokploy registry access if needed, the image-pull/redeploy behavior,
   and the Docker Hub webhook. Verify delivery and a complete deployment in the
   target environment.
3. If necessary, deploy a previously recorded image digest and restore data from
   backup only according to the migration's recovery requirements.
