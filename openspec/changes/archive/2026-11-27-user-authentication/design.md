# Design

## Context

See `proposal.md` for the motivation and the spec deltas for expected behavior.
The application uses TanStack Start, Drizzle, and PostgreSQL. The recipe API
and ElectricSQL shape proxy are server routes; the proxy currently forwards
shape protocol parameters from the client. Recipes do not yet have an owner
column. The legacy application and its data will not be migrated.

## Goals / Non-Goals

**Goals:**

- Integrate Better Auth with the existing PostgreSQL/Drizzle and TanStack Start
   architecture.
- Use the server-side session as the only source of user identity.
- Isolate reads, writes, and live synchronization by user.
- Represent account deletion and recipe deletion consistently through database
   relationships.

**Non-Goals:**

- Migrate data from the legacy application.
- Operate an external identity platform or a custom authentication service.
- Select a specific email provider or OAuth client beyond the required runtime
   configuration.

## Decisions

### Use Better Auth with the existing Drizzle schema

Better Auth is integrated as a server library using the PostgreSQL Drizzle
adapter. Its user, session, account, and verification tables are managed by the
existing Drizzle migration workflow. Better Auth's schema definitions are
included in that workflow so authentication and recipe tables are not managed
by competing migration sources.

Email/password authentication requires email verification. Google, Microsoft,
and Apple are configured as social providers. Automatic account linking is
limited to provider identities with the same verified email address.
Unverified provider emails cannot automatically take over an existing account.

**Alternative:** A custom implementation or an additional authentication
service would require more custom session, account-linking, and deletion logic.
Better Auth better fits the required standard flows and the existing
PostgreSQL/Drizzle stack.

### Authorize all protected server paths from the session

Authentication routes are provided under the shared `/api/auth` path. The app
loads the session for protected pages; every recipe server route validates it
independently. Client data cannot provide a user ID for authorization
decisions.

- On creation, the server sets the owner from the session.
- On deletion, the recipe ID must match both the requested recipe and the
   session owner. Another user's recipe is treated as not found.
- The ElectricSQL proxy also checks the session and sets the owner filter
   server-side. Incoming shape parameters cannot remove or override this filter.
- ElectricSQL remains accessible only on the internal production network;
   browsers access it only through the authenticated app proxy.

**Alternative:** Client-side filtering or a user filter supplied by the browser
would not be access control because a client can modify those values. These
approaches are rejected.

### Delete recipes through a required owner relationship

The recipe table receives a non-nullable foreign key to the Better Auth user
with `ON DELETE CASCADE`. Recipe queries are scoped server-side to that owner.
When an account is deleted, Better Auth removes the user and associated
authentication data; the database atomically removes the recipes with the user
record.

**Alternative:** Separate, subsequent recipe cleanup could leave orphaned
recipes after a failure. The foreign key makes the deletion relationship a
database invariant.

### Discard unassigned existing recipes during the schema change

The migration deletes existing recipe rows without an owner before making the
owner foreign key mandatory. This follows the confirmed requirement not to
transfer unassigned recipes into user accounts. A restorable backup must exist
before the production migration; deleted rows must not be reintroduced into the
active database after a successful rollout.

**Alternative:** Assigning the data to an initial account was not approved and
would implicitly transfer shared existing data to one user.

### Use SMTP for transactional email

Better Auth receives a stable secret and OAuth credentials from the runtime
environment. Verification and account deletion emails are sent through SMTP.
Server, port, sender, and credentials are supplied as runtime configuration for
each deployment. Secrets and provider callbacks are not stored in source code
or the repository.

## Risks / Trade-offs

- **[Accidental data loss during migration]** → Verify a database backup and
   restore procedure before rollout; the approved migration deletes all recipes
   without an owner.
- **[Missing or unsafe provider email verification]** → Allow automatic
   linking only for verified email addresses; verify provider claims and
   Better Auth configuration for each provider.
- **[Bypass of user isolation through synchronization]** → Do not expose
   ElectricSQL publicly; route every shape request through the session-checked
   proxy with a server-side owner filter.
- **[Misconfiguration or SMTP outage prevents registration or verification]**
   → Report missing runtime values explicitly, surface delivery failures, and
   list required variables in the deployment documentation.
- **[OAuth providers change callback or key requirements]** → Document each
   provider configuration and manage credentials only in the deployment
   environment.

## Migration Plan

1. Add the Better Auth schema and owner column in a Drizzle migration. The
    migration removes unassigned recipe rows, then adds the foreign key, delete
    rule, and required indexes.
2. Configure SMTP and OAuth credentials in the target environment before
    activating the new app code in production.
3. Apply the migration and deploy the application with mandatory
    authentication and the protected ElectricSQL proxy.
4. Verify that unauthenticated requests are rejected, data is isolated between
    two users, and account deletion removes the user's recipes.
5. For rollback, deploy the previous app code only with a compatible database
    schema. Deleted unassigned recipes can be restored only from the backup
    created before migration.

## Open Questions

- OAuth applications and callback URLs are configured per deployment; no
   additional data model or access-control changes are required.
