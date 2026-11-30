# Tasks

## 1. Email-only authentication

- [x] 1.1 Remove social provider configuration and linking support from Better Auth; verify production initialization without provider variables and with obsolete provider variables present.
- [x] 1.2 Remove provider controls and handlers from the authentication page; update focused UI tests to verify email sign-in and registration remain available and no provider controls appear.
- [x] 1.3 Update authentication tests to verify direct social sign-in, callback, and account-linking requests cannot create sessions or links; retain coverage for email verification, password changes, sessions, and account deletion.

## 2. Deployment configuration

- [x] 2.1 Remove provider variables from production Compose and `.env.example`; verify Compose configuration resolves without them using non-secret test values.
- [x] 2.2 Update the README's environment and Dokploy instructions to remove provider requirements and callbacks while retaining SMTP and authentication secret guidance; verify the documented variables match Compose.

## 3. Integration verification

- [x] 3.1 Run the focused authentication and deployment checks, typecheck, and production build; verify email/password flows remain functional without social credentials.
- [x] 3.2 With reachable PostgreSQL and SMTP, verify registration, verification, sign-in, and protected recipe access in the production Compose setup; record any unavailable environment prerequisites explicitly.
