# Tasks

## 1. Authentication foundation and database schema

- [x] 1.1 Add Better Auth tables and recipe ownership to Drizzle; create a
  migration that discards unassigned recipes and adds a non-nullable user
  foreign key with `ON DELETE CASCADE`; verify the migration, foreign key, and
  cascade using a disposable PostgreSQL database.
- [x] 1.2 Integrate Better Auth and the Drizzle adapter; configure
  email/password, required verification, Google/Microsoft/Apple, and safe
  linking of verified provider emails; verify with focused auth configuration
  and handler tests.

## 2. SMTP and authentication routes

- [x] 2.1 Implement SMTP delivery for email verification and account deletion
  confirmation; verify recipients, message content, and delivery failures with
  tests.
- [x] 2.2 Provide Better Auth endpoints and session resolution in TanStack
  Start; test registration, unverified sign-in, verified sign-in, sign-out, and
  the rejection of automatic linking for an unverified provider email.

## 3. Secure recipe access and synchronization

- [x] 3.1 Bind recipe creation and deletion to the server-side session and set
  owner IDs only on the server; test API access to owned and foreign recipes
  and requests without authentication.
- [x] 3.2 Bind the ElectricSQL shape proxy to the session and a server-side owner
  filter; test user-isolated shapes, manipulated client parameters, and
  rejected anonymous requests.
- [x] 3.3 Update the README API and synchronization documentation for the
  authenticated endpoints; compare documented paths with the implemented
  routes.

## 4. Sign-in UI and account deletion

- [x] 4.1 Add sign-in and registration UI and protect the recipe page; test
  sign-in, verification state, error display, and sign-out at the component and
  route levels.
- [x] 4.2 Implement user-initiated account deletion with explicit confirmation;
  run UI and integration tests that verify authentication data and all recipes
  for the deleted user.

## 5. Document deployment configuration

- [x] 5.1 Add the Better Auth secret, base URL, OAuth variables, and SMTP
  configuration to `.env.example`, Compose, and the operations documentation;
  verify the example is complete and contains no real secrets.
- [x] 5.2 Update operations and security documentation, including provider
  callback URLs, private ElectricSQL access, and a pre-migration backup; verify
  documented deployment steps against the Compose configuration.

## 6. Verify integration

- [x] 6.1 Run end-to-end scenarios with two users for sign-in, recipe isolation,
  sign-out, and account deletion; ensure neither the API nor synchronization
  exposes another user's recipes.
- [x] 6.2 Run `npm run test`, `npm run typecheck`, `npm run lint`,
  `npm run format`, and `npm run build`; inspect all results.
