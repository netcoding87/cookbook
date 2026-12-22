# Cookbook

> A recipe management app built with TanStack Start, TanStack DB, ElectricSQL,
> and PostgreSQL.

Cookbook lets users create, edit, and delete recipes. Each recipe has a unique
ID, so multiple recipes may share the same name.

> **Security:** Private recipe API and synchronization requests require a
> verified session and are scoped to the signed-in user. Anyone with an enabled
> share link can read that recipe without signing in. Keep ElectricSQL on a
> private network; browsers must access it only through the authenticated app
> proxy.

## Architecture

```text
Browser: React + Chakra UI + TanStack DB Collection
   |                               |
   | Mutations                     | Shape proxy
   v                               v
TanStack Start API             ElectricSQL
   |                               |
   +----------> PostgreSQL <-------+
                 Drizzle
```

### Architecture principles

- **Persistence:** PostgreSQL is the durable source of truth.
- **Synchronization:** ElectricSQL streams only the signed-in user's recipes to
  that user's TanStack DB collection. One collection lives for the whole
  verified session and is shared by all signed-in pages, so returning to the
  overview or opening a recipe needs no new initial synchronization.
- **Writes:** The app API writes to PostgreSQL and returns a transaction ID so
  the collection can wait for synchronization.
- **Type safety:** Strict TypeScript and server-side validation provide
  consistent handling of recipe data.
- **Typography:** Fontsource bundles Gloria Hallelujah locally for the
  Cookbook wordmark.
- **Schema and migrations:** Drizzle manages the database schema and
  migrations.
- **Routing:** TanStack Start uses file-based routes. Recipes are listed at
  `/`, read at `/:id`, created at `/new`, and edited at `/:id/edit`. An enabled
  share link opens a separate read-only view at `/share/:token`.
- **Overview URL state:** Applied overview filters, the sort order, and the
  search term (`q`) are validated search parameters of `/` (defaults omitted),
  so filtered views can be reloaded, bookmarked, and opened in new tabs.
  Returning from a recipe restores the selections last applied in the current
  tab and session.
- **Recipe search:** The overview search matches every entered word in titles,
  subtitles, tags, and ingredient names, ignoring case and diacritics. It runs
  client-side over the synchronized collection (`src/lib/recipe-search.ts`),
  so it also works on stale recipes during synchronization failures.
- **Ingredient sorting:** dnd-kit provides pointer, touch, and keyboard
  drag-and-drop for recipe ingredients.
- **Error handling:** A shared `ErrorState` presentation (illustration,
  heading, description, optional action) covers page and section failures with
  three local illustration categories: connection/synchronization, unavailable
  content, and unexpected errors. TanStack Router renders configured error and
  not-found fallbacks, and a Chakra-independent boundary protects the outer
  provider. Recovery actions prefer targeted retries and warn before
  discarding an unsaved recipe draft.

## Project structure

```text
cookbook/
├── src/
│   ├── components/
│   │   ├── recipes/          # Recipe interface
│   │   └── ui/               # Chakra UI snippets and provider
│   ├── db/                   # Schema, database connection, and collection
│   ├── lib/                  # Shared validation
│   ├── routes/               # Pages and server APIs
│   ├── test/                 # Test setup, MSW handlers, test environment
│   ├── router.ts             # Router configuration
│   ├── server.ts             # Server entry and request cancellation handling
│   └── routeTree.gen.ts      # Generated route tree
├── drizzle/                  # Generated database migrations
├── e2e/                      # End-to-end journeys (Playwright)
├── openspec/                 # Specifications and changes
├── legacy/                   # Previous Electron app for reference
├── Dockerfile                # Minimal app image (server output and migrations)
├── docker-compose.yaml       # Production ElectricSQL service
├── docker-compose.override.yaml # Local PostgreSQL and local ports
├── renovate.json             # Automated dependency updates
└── AGENTS.md                 # AI agent guidance
```

The legacy app and its data are not migrated. The new app uses a separate
dataset.

### Reading and managing recipes

Select a recipe tile to view its saved details. From the reading view, choose
**Bearbeiten** to edit it. The menu next to it (**Weitere Aktionen**) offers
**Drucken / PDF** and **Löschen**, which deletes the recipe after confirmation.
Choose **Rezept anlegen** from the recipe list to create a recipe; the form can
also be filled from a link (see [Importing recipes](#importing-recipes)). Only the
recipe name is required. Add optional details, tags, ordered ingredients, and formatted
preparation as needed; ingredient rows require a name. The ingredient table
automatically provides a new row when you enter a value. Drag an ingredient's
row to reorder it, or focus the row and use Space, the arrow keys, and Space
again to move it with the keyboard. The remove action deletes a row. Preparation supports bold,
italic, underline, and ordered or unordered lists. Tag suggestions come from
your own saved recipes.

An optional image can be a JPEG, PNG, GIF, or WebP of up to 10 MiB. Drag an
image into the upload area or browse to select it. The preview then provides
**Bild ändern** and **Bild entfernen** actions. Select **Rezept speichern** to
save; new recipes return to the list, while edited recipes return to their
reading view.

Unsaved changes require confirmation before leaving the form within the app.
Reloading the page or closing the tab does not show a browser warning and can
discard unsaved changes. If another session has saved a newer version, your
draft remains in the form. You can choose **Gespeicherte Version neu laden**
and confirm to discard the draft and load the latest saved version.

When a browser tab becomes visible again, the app verifies the current session.
The recipe screen is temporarily hidden during this check but remains mounted,
so returning to the same session does not reset the current route or draft.

### Sharing recipes by link

In the recipe reading view, enable **Rezept über Link teilen** and copy the
link. Anyone with the link can see all saved recipe details and forward the
link, even without an account. Opening or reloading it shows the latest saved
version in the application layout, with a theme selector but no account or
recipe management controls. The initial HTML includes a document and Open Graph
title using the current recipe name; invalid or disabled links use generic
metadata, and lookup failures are reported as errors. Shared responses use
no-store, no-referrer, and noindex protections. The theme follows the system
unless a preference has been saved. Shared images are delivered without their
original metadata; the saved original remains unchanged.

The initial HTML of an enabled shared recipe also contains the recipe as
schema.org `Recipe` JSON-LD: name, subtitle, category, tags, servings,
preparation and cooking times (where readable as durations), ingredients,
steps, the image link, and the source if it is a web link. The rating, rest
time, and difficulty are not included. Other Cookbook instances import shared
links through this data. The image link contains the share token, which is
already part of the page URL. The image link uses `BETTER_AUTH_URL` as its
origin and is left out if that is not set.

Disabling sharing blocks subsequent requests, but cannot recall copies already
made. Re-enabling sharing creates a new link; previous links remain invalid and
the new link must be shared again. Links are not listed publicly, but must be
treated as secrets.
Sharing requires the app to be reachable by recipients. Configure reverse
proxies and access logs not to record share URLs or token-bearing query strings,
and do not cache shared pages or API responses.

### Importing recipes

On the **Rezept anlegen** page, choose **Aus Link importieren** above the form
and enter a link in the dialog, or **aus Foto importieren** to import a photo (see
[Importing from a photo](#importing-from-a-photo)). The import is not offered
when editing an existing recipe. Closing a dialog while an import is running,
or leaving the page, cancels the import: the form stays unchanged and a
response that still arrives is ignored. Supported link sources are:

- Share links of this Cookbook instance, read directly from the database. The
  copy keeps the recipe content, tags, category, difficulty, and image, but not
  the rating, and never stores the share link itself. The original recipe and
  its sharing state are unchanged.
- Recipe pages that publish schema.org `Recipe` data as JSON-LD, such as
  Chefkoch. Name, short description, servings, preparation and cooking times,
  ingredients, steps, and the image are imported; the page link becomes the
  source. Category, difficulty, rating, and page keywords are left empty.
  Share links of other Cookbook instances are imported this way too; their
  tags and, if the name matches, category are kept, and the source is the
  original web source instead of the share link.
  Ingredient text is split into amount, predefined unit, and name where
  possible; otherwise the full text is kept as the name. Pages without such
  data are reported as unsupported.

Signed-in visitors of a shared recipe can choose **Zu meinen Rezepten
hinzufügen** instead. It opens `/new` with the share token in browser history
state, not in the address; the page clears the token from that history entry
and imports the recipe automatically.

A successful import fills the whole form, including the image, as an unsaved
draft; fields are never merged. The dialog closes afterwards and can be opened
again to try further links. A new import replaces the form without asking while it is empty or
unchanged since the last import, and asks first after manual edits. Nothing is
saved until **Rezept speichern** is selected, and the usual unsaved-changes
warning applies. If the image cannot be imported, the form is filled without it
and says so. Errors are shown below the link field, which keeps the link for a
retry.

External pages and images are requested only by the server. Requests use
`http` or `https` without credentials, follow at most five redirects, time out
after ten seconds, and are limited to 3 MB of HTML and 10 MiB per image. Each
connection is checked at connect time and refused if any resolved address is
loopback, private, link-local, carrier-grade NAT, multicast, reserved,
documentation, NAT64, or IPv4-mapped. Each user can start ten imports per ten
minutes; this in-memory limit is local to one application instance and resets
on restart. Import logs contain only the failure kind, never the link or a
share token.

#### Importing from a photo

When a recognition service is configured (see
[Photo recognition](#photo-recognition)), the import line also offers **aus Foto
importieren**. Its dialog offers **Foto aufnehmen**, which opens the device camera,
and **Foto auswählen**, which opens the file or photo library picker; on devices
without a camera both open the picker. One photo is imported per scan.

The browser decodes the photo, applies its orientation, and sends a JPEG of at
most 2048 px on the long edge, which also converts formats such as HEIC and
drops EXIF data. The server re-encodes it to at most 1568 px without any
metadata and sends it to the configured OpenAI-compatible service, which
returns structured recipe data. If the photo shows several recipes, the most
complete one is imported. Text keeps the photo's language. Ingredient lines and
durations go through the same parsing as link imports; source, category,
difficulty, rating, tags, and the image stay empty, so a photo import also
removes an image the form had. Text in the photo is treated as recipe content
only, and the result is validated and sanitized like any other import.

The photo is used only for recognition: it is not stored, not used as the
recipe image, and neither the photo nor the recognized text is logged. The
dialog tells users that the photo is sent to a recognition service. The result
fills the form like a link import, with the same replace and confirmation
rules. Unsupported photos, photos without a recognizable recipe, an unavailable
service, and exceeded limits are reported inline in the dialog, which stays
open for another photo.

Each user can start five photo imports per ten minutes, and all users together
`RECIPE_PHOTO_IMPORT_DAILY_LIMIT` per day (default 100). These in-memory limits
are separate from the link import limit, local to one application instance,
and reset on restart. Requests beyond a limit never reach the service. A
cancelled photo import still counts against these limits; the server stops
waiting for the recognition service once it notices the closed request and
logs `Foto-Import abgebrochen` instead of a failure.

### Printing and PDF

In a recipe's reading view, open the actions menu next to **Bearbeiten** and
choose **Drucken / PDF** to open the browser's print dialog. The layout
includes the recipe image, tags, rating, and difficulty, and excludes navigation, actions, and category. Where the browser offers
**Save as PDF**, select it in the print dialog to create a PDF. Available
destinations and pagination depend on the browser and device.
Mobile print workflows have not been verified on physical devices.

### Authentication image

The authentication screen uses the local JPEG at `public/login-image.jpg`.
Replace this file with another JPEG using the same name to change the image;
wide screens crop it to fill the image panel. Rebuild and redeploy the app (or
rebuild the Docker image) to include the replacement.

### About page and build information

Signed-in users can open **Über Cookbook** from the avatar menu to see the
deployed build date and short commit SHA, the functionality changelog, and the
dependency inventory. The changelog includes `feat` and `fix` Conventional
Commits from the available Git history; other commit types are omitted.

When photo import is enabled (see the `RECIPE_VISION_*` variables), the version
section also shows the configured recognition model (`RECIPE_VISION_MODEL`) as
**Fotoerkennung**. The page reads it at runtime from the authenticated
`/api/about` endpoint, which returns only the model identifier, never the
service address, API key, or daily limit. Without a complete recognition
configuration, the entry is omitted.

The inventory is generated in CycloneDX format from `package-lock.json`. It
includes the complete dependency tree, including transitive and development
dependencies, with license information where available. The SBOM is kept as a
separate static asset and loaded by the About page. The `0.0.0` package version
in `package.json` is an internal identity for SBOM generation, not a release
version.

Run `npm run generate:about` to generate the version, changelog, and SBOM assets
in `public/about/`. `npm run dev` and `npm run build` generate them
automatically. Development builds show `dev`; production builds use the UTC
build date and commit SHA supplied by the publishing workflow. For a local
production build with release metadata:

```bash
BUILD_DATE=2026-12-08 BUILD_SHA=0123456789abcdef npm run build
```

### Installing as an app (PWA)

Production builds ship as an installable progressive web app. Open the
deployed application in the browser and choose **Add to Home Screen** (iOS
Safari share menu) or accept the install prompt (Android Chrome and desktop
browsers). The installed app opens in a standalone window with the Cookbook
icon.

The service worker precaches static build assets for faster repeat loads and
updates itself automatically on new deployments. It never caches
authenticated APIs, recipe synchronization, or shared-recipe content, so the
app requires a network connection for recipe data; there is no offline mode.
The service worker is not registered in development.

The icon set in `public/` (favicon, apple-touch-icon, standard and maskable
PWA icons) is generated from `public/cookbook.svg`. After changing the brand
mark, regenerate and commit the icons:

```bash
npm run generate:pwa-assets
```

## Getting Started

### Requirements

- **Node.js** and npm for local development, in the version pinned for
  [Volta](https://volta.sh/) in `package.json` (`volta.node`).
- **Docker and Docker Compose** for PostgreSQL and ElectricSQL.
- **Git** for version control.
- **OpenSpec CLI** for spec-driven development:
  <https://openspec.dev/>.

### Initial setup

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd cookbook
   ```

2. **Install dependencies**

   ```bash
   npm ci
   ```

3. **Create the environment file**

   ```bash
   cp .env.example .env
   ```

   Do not overwrite an existing `.env` file. Replace the placeholders with
   local values. The database name, user, and password must match across the
   PostgreSQL variables and both database URLs. Set `ELECTRIC_URL` to
   `http://localhost:3001` when running the app on the host. Configure
   `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, and SMTP credentials before starting
   the app. Sign-in and registration use an email address and password only.
   URL-encode special characters in database credentials.

4. **Start Docker services**

   ```bash
   docker compose up -d
   ```

   Compose uses both `docker-compose.yaml` and
   `docker-compose.override.yaml` locally. It starts PostgreSQL, ElectricSQL,
   and Mailpit in the background; the app runs locally through Vite.

5. **Apply database migrations**

   ```bash
   npm run db:migrate
   ```

   PostgreSQL must be reachable. Check the Docker service status if needed:

   ```bash
   docker compose ps
   docker compose logs postgres electric
   ```

   Optionally, seed ten sample recipes for an existing account:

   ```bash
   npm run db:seed -- user@example.com
   ```

   On a fresh setup, first start the app as described below and register an
   account, then run this command with that account's email. The command uses
   `DATABASE_URL` from the environment or `.env` and accepts only local
   PostgreSQL URLs without query parameters. Repeating it preserves existing
   sample recipes and restores missing ones.

6. **Start the development server**

   ```bash
   npm run dev
   ```

7. **Open the app**

   The app is available at <http://localhost:5371>.

### Local services

| Service     | Address                           | Purpose                    |
| ----------- | --------------------------------- | -------------------------- |
| Vite app    | <http://localhost:5371>           | Local recipe management    |
| PostgreSQL  | `127.0.0.1:15432`                 | Persistent database        |
| ElectricSQL | <http://localhost:3001/v1/health> | Synchronization and status |
| Mailpit     | <http://localhost:8025>           | Local email inbox          |

Docker ports are bound to `127.0.0.1` only. PostgreSQL data is stored in a
named Docker volume and persists after `docker compose down`. PostgreSQL
initialization variables are applied when an empty data directory is first
created; changing `.env` later does not automatically update an existing
database user.

Local PostgreSQL uses the major version of the production database. A new
major version cannot open the data of the previous one, so each major
version gets a new volume. To keep local data from the PostgreSQL 17
volume `cookbook_postgres_data`, dump it with a temporary container before
starting the new version, restore it into the new database and recreate
ElectricSQL so it builds its shapes from the restored data:

```sh
set -a; . ./.env; set +a
docker compose down
docker run -d --name cookbook-pg17 \
  -v cookbook_postgres_data:/var/lib/postgresql/data postgres:17-alpine
until docker exec cookbook-pg17 pg_isready -U "$APP_DB_USER" -d "$APP_DB_NAME"; do sleep 1; done
docker exec cookbook-pg17 pg_dump -U "$APP_DB_USER" -d "$APP_DB_NAME" > cookbook.sql
docker rm -f cookbook-pg17
docker compose up -d --wait postgres
docker compose exec -T postgres \
  psql -v ON_ERROR_STOP=1 -U "$APP_DB_USER" -d "$APP_DB_NAME" < cookbook.sql
docker compose up -d --force-recreate
```

After checking the restored data, remove `cookbook.sql` and the old volume
with `docker volume rm cookbook_postgres_data`.

To capture authentication emails locally, use these SMTP settings in `.env`
when running the app with Vite:

```dotenv
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_USER=local
SMTP_PASSWORD=local-only
SMTP_FROM=Cookbook <no-reply@example.test>
```

Restart Vite after changing `.env`. Open the Mailpit inbox to use verification
and password reset links. Mailpit captures messages rather than delivering
them externally; its messages do not persist when the container is removed.
Mailpit accepts any SMTP credentials without TLS, so these settings are for
local testing only.

### Environment variables

#### Backend

| Variable              | Purpose                                                   |
| --------------------- | --------------------------------------------------------- |
| `APP_DB_NAME`         | Database name used when initializing local PostgreSQL     |
| `APP_DB_USER`         | Database user used when initializing local PostgreSQL     |
| `APP_DB_PASSWORD`     | Database password used when initializing local PostgreSQL |
| `APP_DB_URL_USER`     | Optional URL-encoded database user for ElectricSQL        |
| `APP_DB_URL_PASSWORD` | Optional URL-encoded database password for ElectricSQL    |
| `APP_DB_URL_HOST`     | PostgreSQL hostname reachable by ElectricSQL in Compose   |
| `APP_DB_URL_PORT`     | PostgreSQL port reachable by ElectricSQL in Compose       |

Compose builds ElectricSQL's `DATABASE_URL` from these settings. Locally,
ElectricSQL connects to `postgres:5432`; set the host, port, and TLS mode to
values reachable from the Compose service when deploying. Set the optional
URL-encoded credential variables only when the corresponding database
credentials contain URL-reserved characters.

#### Frontend

| Variable             | Purpose                                                          |
| -------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`       | PostgreSQL connection for migrations and the app                 |
| `ELECTRIC_URL`       | Private ElectricSQL URL used by the app                          |
| `BETTER_AUTH_URL`    | Canonical public URL of the app, including its scheme            |
| `BETTER_AUTH_SECRET` | Random secret used by Better Auth; use a unique value per deploy |
| `SMTP_HOST`          | SMTP server hostname                                             |
| `SMTP_PORT`          | SMTP server port, commonly `587` or `465`                        |
| `SMTP_SECURE`        | Whether SMTP uses implicit TLS (`true` for port `465`)           |
| `SMTP_USER`          | SMTP authentication username                                     |
| `SMTP_PASSWORD`      | SMTP authentication password                                     |
| `SMTP_FROM`          | Sender address for authentication and account emails             |

#### Photo recognition

The photo import is optional and only offered when base URL and model are set.

| Variable                          | Purpose                                                                    |
| --------------------------------- | -------------------------------------------------------------------------- |
| `RECIPE_VISION_BASE_URL`          | OpenAI-compatible API base URL, for example `https://openrouter.ai/api/v1` |
| `RECIPE_VISION_MODEL`             | Model ID with image input                                                  |
| `RECIPE_VISION_API_KEY`           | Optional bearer API key; not needed for services without authentication    |
| `RECIPE_PHOTO_IMPORT_DAILY_LIMIT` | Optional photo imports of all users per day, default `100`                 |

The app sends one `POST {base URL}/chat/completions` request per photo with a
strict JSON schema `response_format`. The recommended setup is
[OpenRouter](https://openrouter.ai) with a Claude Sonnet model, which handles
handwriting and difficult photos well; a Claude Haiku model is cheaper and
usually sufficient for printed recipes. Take the exact model ID from
OpenRouter's model list. A self-hosted service such as Ollama works too, for
example `RECIPE_VISION_BASE_URL=http://ollama:11434/v1` with a vision model and
no API key; small local models recognize handwriting less reliably.

Photos leave the server when an external service is configured. Set a spending
limit on the API key at the provider, and in OpenRouter's privacy settings
allow only providers without data retention or training on inputs. The
endpoint is operator configuration and is requested directly with a 60 second
timeout, not through the safe fetcher used for user-supplied links, so private
network addresses such as a local Ollama are allowed. Keep the API key in the
deployment environment; it is never sent to browsers or written to logs.

Users only see a general message when recognition fails. The server log names
the cause, without the photo, recognized text, or API key, for example:

```text
Foto-Import fehlgeschlagen: recognition-unavailable (HTTP 404: No endpoints found matching your data policy)
Foto-Import fehlgeschlagen: recognition-unavailable (HTTP 429: Provider returned error (provider Google AI Studio): Resource has been exhausted (e.g. check quota). [RESOURCE_EXHAUSTED])
Foto-Import fehlgeschlagen: recognition-unavailable (timeout after 60 s)
Foto-Import fehlgeschlagen: recognition-unavailable (network ECONNREFUSED)
Foto-Import fehlgeschlagen: no-recipe (model output does not match the schema at steps, finish_reason length)
```

Common OpenRouter causes are a misspelled model ID (`HTTP 400`), an invalid key
(`HTTP 401`), missing credits or a reached key limit (`HTTP 402`), and
`HTTP 404` "No endpoints found" when the model lacks image input or strict
`json_schema` output, or when the account's privacy settings exclude all of its
providers. `HTTP 429` comes from the upstream provider's rate limit; `:free`
model variants share small quotas and fail this way often.

Configure `DATABASE_URL` and `ELECTRIC_URL` for the app separately from the
backend's `APP_DB_URL_HOST` and `APP_DB_URL_PORT`. URL-encode special characters
in database credentials used in connection URLs. Keep all credentials and
secrets in the deployment environment, never in the repository. Generate a
production `BETTER_AUTH_SECRET` with a cryptographically secure random source,
for example `openssl rand -base64 32`.

## Database and synchronization

### Migrations

```bash
npm run db:generate  # Generate a migration after a schema change
npm run db:migrate   # Apply pending migrations
```

For local development, PostgreSQL must be reachable and `DATABASE_URL` must be
set; the Vite development server never migrates by itself. Commit generated
migrations and metadata.

The production server applies pending migrations from `drizzle/` when it
starts (`src/db/migrate-on-start.plugin.ts`) and answers no request before they
are applied. A PostgreSQL advisory lock keeps instances that start at the same
time from applying a migration twice. If a migration fails, the server logs
`Datenbankmigration fehlgeschlagen: ...` without the connection string and
exits with a non-zero code; a successful start logs
`Datenbankmigrationen sind aktuell.`

The `0005_use_email_for_auth_name` data migration replaces all existing account
names with their email addresses. Before the first deployment containing it,
create and verify a restorable database backup and stop all older app instances
so they cannot write separate names after the migration. Start the new image
only after those steps; its startup applies the migration automatically.
Verify that existing accounts can sign in and retain their recipes and avatars,
and that no names differ from their emails:

```sql
SELECT count(*) FROM "user" WHERE "name" IS DISTINCT FROM "email";
```

The count should be zero. Rolling back the image does not restore previous
names; recovering them requires the backup. If older code is restored, prevent
it from writing separate names before deploying the new version again.

Custom avatar crops are stored in PostgreSQL alongside account data and are
deleted with their user account. Include them in database backups. Apply the
avatar migration before deploying the new application; rolling the application
back leaves the additive avatar table unused. Dropping that table would
permanently delete the saved custom avatars.

Recipe details and original recipe images are also stored in PostgreSQL and
must be included in backups. Apply the additive recipe migrations before
deploying code that uses the expanded schema. Rolling back application code
can leave the added columns and image table in place; dropping them would lose
the corresponding data.

### API endpoints

| Methods                | Path                       | Purpose                                                                  |
| ---------------------- | -------------------------- | ------------------------------------------------------------------------ |
| `GET`, `POST`          | `/api/auth/*`              | Better Auth email/password, verification, sessions, and account deletion |
| `GET`                  | `/api/electric/recipes`    | Read the authenticated user's ElectricSQL recipe shape                   |
| `GET`, `PUT`, `DELETE` | `/api/avatar`              | Read, replace, or remove the authenticated user's custom avatar          |
| `GET`                  | `/api/account/password`    | Check whether the authenticated user has a password                      |
| `GET`                  | `/api/recipes`             | Read a current owned recipe by ID without caching                        |
| `POST`                 | `/api/recipes`             | Create a recipe for the authenticated user                               |
| `PUT`                  | `/api/recipes`             | Update an owned recipe using its expected revision                       |
| `DELETE`               | `/api/recipes`             | Delete an owned recipe by ID                                             |
| `GET`                  | `/api/recipe-image`        | Read an owned recipe image by recipe ID                                  |
| `POST`                 | `/api/recipe-import`       | Import a recipe draft from a link without saving it                      |
| `POST`                 | `/api/recipe-photo-import` | Recognize a recipe draft from one photo without saving it or the photo   |

Recipe and synchronization endpoints require a verified session. The server
sets recipe ownership from that session; client-supplied owner IDs and Electric
shape filters are not trusted. Deleting another user's recipe returns `404`.
Expose the app proxy to browsers, but do not expose ElectricSQL directly.

Recipe creation and updates return a PostgreSQL transaction ID for Electric
synchronization. Updates compare the submitted revision atomically and return
`409` for a stale owned recipe; unauthorized or missing recipes return `404`.
Recipe and image changes are committed together. Images are stored separately
from the synchronized recipe shape, served with `Cache-Control: no-store`, and
deleted with the recipe or its owner. JPEG, PNG, GIF, and WebP files up to
10 MiB are stored unchanged.

Avatar requests also require a verified session; ownership is derived from the
session and responses are not cacheable. The server validates and re-encodes
the submitted crop before storing it.

Account deletion requires a verified, fresh session and the matching account
email in the settings confirmation dialog. Deletion takes effect immediately;
the application sends a notification email afterward and reports a sending
failure separately from the completed deletion.

Recipe synchronization state is scoped to the current session. Authenticated
shape responses are not stored by compliant browser or intermediary caches,
and current clients reject results from a previous session. When deploying
the session-isolation change, reload every existing application tab: older
clients may still use previously cached responses and do not send the
session-consistency precondition. Configure any external proxy or CDN to honor
`Cache-Control: no-store`; a server response cannot remove entries that were
already cached.

While the synchronization stream is failing, recipes that were already
synchronized in the current verified session stay readable with a visible
stale-data warning. Creating, importing, editing, deleting, and sharing changes are
blocked at both the controls and the mutation entry points until the stream
recovers automatically; an already open recipe form keeps its draft locally
editable and only re-enables saving (with the usual revision conflict check)
after recovery. A failure before the first completed synchronization shows an
error instead of an empty list, and a failed session verification continues to
hide private content entirely.

Better Auth does not disclose whether a registration email already exists. If a
verification message does not arrive, users can request another link from the
verification screen. The resend reports SMTP delivery errors; operators should
also check server logs and SMTP settings when delivery fails. SMTP acceptance
is logged without recipient details and does not guarantee final delivery.

Users can request a password reset from the sign-in screen. Reset links expire
after one hour and can each be used once; other previously issued links remain
usable until used or expired. A successful reset ends all existing sessions and
requires signing in again. An unverified account still requires separate email
verification. Requests receive the same response whether or not an account
exists, including when reset email delivery fails. If a link does not arrive,
check the spam folder or try again; operators can check the sanitized
`Password reset email delivery failed` log and SMTP configuration.

The password reset page and recovery API responses use `Cache-Control: no-store` and
`Referrer-Policy: no-referrer`. Configure external proxies and access logs to
avoid recording reset URLs, including the token-bearing callback path and query
strings. Better Auth applies its default production rate limit of three reset
requests per minute per resolved client IP, falling back to a shared per-path
bucket when no trusted IP is available. The default in-memory limiter is local
to each application instance; deployments with multiple instances need
appropriate shared or upstream rate limiting.

New passwords must have at least eight characters, an uppercase letter, a
lowercase letter, and a digit. Better Auth also limits passwords to 128 UTF-16
code units. These rules are checked on the server as well as in the
registration and recovery forms; existing passwords remain valid for sign-in.

## Tests and code quality

```bash
npm run test              # Unit and component tests (Vitest, MSW)
npm run test:integration  # Integration tests against PostgreSQL and ElectricSQL
npm run test:e2e          # End-to-end journeys in headless Chromium (Playwright)
npm run test:coverage     # Unit and integration tests with a coverage report
npm run typecheck         # Check TypeScript
npm run lint              # Run ESLint
npm run format            # Check formatting with Prettier
npm run build             # Create a production build
```

The tests are organized in three levels:

- **Unit** tests live next to the code as `*.test.ts(x)` and cover most
  behavior, including error cases. They need no services: HTTP requests are
  answered by [MSW](https://mswjs.io/) handlers, and component tests use the
  real router and recipe scope with an in-memory synchronization stream.
- **Integration** tests (`*.integration.test.ts`) cover what needs a real
  database or ElectricSQL, such as authentication, ownership, share links and
  the recipe shape.
- **End-to-end** tests in `e2e/` run a few user journeys against the
  production build: registration and sign-in, creating, editing and deleting
  a recipe, recipe images, share links, and overview search and filters.

Integration and end-to-end tests need a running Docker. They start their own
disposable PostgreSQL, ElectricSQL and (for end-to-end) Mailpit containers
with [Testcontainers](https://testcontainers.com/), migrate the database and
remove everything afterwards. They do not read `.env` and do not use the
Compose services. Before the first end-to-end run, install the browser with
`npx playwright install chromium`. `npm run test:e2e` builds the app first;
set `E2E_SKIP_BUILD=1` to reuse an existing build. Failed journeys keep a
trace, screenshot and video in `test-results/`; open the report with
`npx playwright show-report`.

`npm run test:coverage` writes a text summary and an HTML report to
`coverage/`. There is no minimum threshold; the report shows where tests are
missing.

### Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to
`master`:

| Job           | Runs                                                     |
| ------------- | -------------------------------------------------------- |
| `checks`      | Type check, lint, format check and production build      |
| `unit`        | Unit tests with coverage (artifact `coverage-unit`)      |
| `integration` | Integration tests with coverage (`coverage-integration`) |
| `e2e`         | End-to-end tests (artifact `playwright-report`)          |

On `master`, the image is published only after all four jobs passed (see
[Image publication](#image-publication)). Protect `master` with a branch
ruleset that requires a pull request and the status checks `checks`, `unit`,
`integration` and `e2e`.

### Dependency updates

[Renovate](https://docs.renovatebot.com/) keeps npm packages, the Node
version, service images and GitHub Actions current (`renovate.json`). It opens
pull requests on Monday mornings (Europe/Berlin), only for releases that are
at least three days old. Each pull request runs the same required checks as
any other.

| Update                                                        | Merge                           |
| ------------------------------------------------------------- | ------------------------------- |
| Patch and minor of packages, Node and images at 1.0 or higher | Automatic, once all checks pass |
| Major updates                                                 | Manual                          |
| Packages below 1.0 (including the TanStack DB group)          | Manual                          |
| Lockfile maintenance (also moves `nitro-nightly`)             | Manual                          |

Related packages are grouped into one pull request. The ElectricSQL,
PostgreSQL and Mailpit images are pinned to explicit versions and updated
together in Compose and in the test environment (`src/test/environment/stack.ts`),
so production runs the version the tests verified. The Node version lives in
`volta.node` and the `Dockerfile`; the workflows read it from `package.json`.
The legacy app is excluded. The "Dependency Dashboard" issue lists all pending
updates.

Automatically merged updates are published and deployed like any other
`master` commit. Repository settings managed outside the repository:

- Install the Renovate GitHub App for the repository.
- Enable "Allow auto-merge" in the repository settings, so GitHub merges an
  eligible update once the required checks passed.
- Do not add Renovate as a bypass actor to the `master` ruleset.

Check a configuration change with
`npx --yes --package renovate -- renovate-config-validator --strict`.

### Coding Guidelines

- Use strict TypeScript and the `@/*` alias for application imports.
- Prettier uses single quotes, no semicolons, and trailing commas.
- Prefer existing library features and established standards.
- Surface storage and synchronization errors.
- Do not manually edit the generated route tree or Drizzle metadata.

### React Conventions

- Sort JSX props alphabetically; place spread props last.
- Keep Chakra UI snippets in `src/components/ui/` as generated upstream and do
  not reorder their props to match this convention.

## Image publication

GitHub Actions builds the Dockerfile for `linux/amd64` and publishes
`netcoding87/cookbook:latest` to Docker Hub on pushes to `master`, once the
`checks`, `unit`, `integration` and `e2e` jobs of the CI workflow passed for
that commit. The CI workflow calls `deploy.yml` for this. Create the
`netcoding87/cookbook` Docker Hub repository and configure these GitHub Actions
repository secrets before the first publication:

- `DOCKERHUB_USERNAME`: Docker Hub username with access to the repository.
- `DOCKERHUB_TOKEN`: Docker Hub access token authorized to push the image.

The image contains only the Node runtime, the built server in `.output/`
(with its bundled and traced dependencies such as `sharp`) and the migrations
in `drizzle/`; it has no project `node_modules`, development tools or sources.

The workflow publishes the image only; it does not call Dokploy.

## Dokploy deployment

1. Provision and back up a dedicated PostgreSQL instance. ElectricSQL requires
   logical replication (`wal_level=logical`) and a database user with the
   required replication and schema privileges.
2. Publish the first image as described above before deploying the app. Record
   the current image digest for rollback.
3. Configure ElectricSQL as a Compose project in Dokploy using only
   `docker-compose.yaml`; do not include the local override. Set
   `APP_DB_NAME`, `APP_DB_USER`, and `APP_DB_PASSWORD`, plus
   `APP_DB_URL_HOST`, and `APP_DB_URL_PORT` for the
   external PostgreSQL instance.
4. Create a separate Dokploy application using the Docker image
   `netcoding87/cookbook:latest`. Configure registry pull credentials in
   Dokploy if the image is private. Set the application's `DATABASE_URL` to
   the external PostgreSQL connection string, `ELECTRIC_URL` to the private
   ElectricSQL address, and `PORT` to `3000`. URL-encode special characters in
   database credentials and use appropriate TLS settings.
5. Connect the app and ElectricSQL to a shared private network appropriate for
   the Dokploy deployment, with DNS or an alias that resolves to ElectricSQL
   from the app. The Compose default network is project-scoped and is not
   automatically shared with the separate application. Configure
   `ELECTRIC_URL` using the reachable network name and port `3000`; verify
   connectivity from the app. Keep ElectricSQL off public routes and ports.
6. Set the application's `BETTER_AUTH_URL` to its canonical public HTTPS URL
   and generate a unique `BETTER_AUTH_SECRET`. Configure the secret and
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and
   `SMTP_FROM` as protected application environment variables. To enable the
   optional photo import, also set the `RECIPE_VISION_*` variables (see
   [Photo recognition](#photo-recognition)). Route public
   traffic only to the app on container port `3000`; browsers must use the
   authenticated app proxy.
7. Before applying the ownership migration, create and verify a restorable
   database backup. The migration deletes recipes without an owner. The app
   applies migrations at startup, so do not roll it out until the backup and
   all runtime configuration are ready.
8. Configure a webhook in the Docker Hub repository to trigger the Dokploy
   deployment, and configure Dokploy to pull the updated image and recreate
   the app. Verify that Dokploy accepts Docker Hub's webhook request and check
   both Docker Hub delivery history and Dokploy deployment logs. A successful
   image publication alone does not confirm deployment. If delivery or
   redeployment fails, pull and redeploy manually.

For rollback, deploy a previously recorded image digest that remains available
in the registry. Rolling back the image does not reverse database migrations;
restore data from a verified backup only when the migration recovery requires it.

An end-to-end Docker Hub webhook and Dokploy deployment has not been verified.

## Git and OpenSpec

Develop each feature on a separate feature branch and merge it into `master`
through a pull request once the CI checks pass. Follow
[Conventional Commits](https://www.conventionalcommits.org/), for example
`feat(recipes): add recipe creation`. Dependency updates are maintenance and
need no OpenSpec change (see [Dependency updates](#dependency-updates)).

OpenSpec uses the `spec-driven` schema. Describe new features as changes with a
proposal, design, specs, and tasks before implementation. Keep tasks and specs
up to date during implementation and archive them after review. For example:

```bash
openspec new change <name>
openspec status --change <name>
openspec instructions apply --change <name>
openspec validate <name> --strict
```

See [AGENTS.md](./AGENTS.md) for additional required AI agent guidance. Update
the README and agent instructions when relevant behavior changes.
