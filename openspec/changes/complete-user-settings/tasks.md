# Tasks

## 1. Custom avatar persistence and API

- [ ] 1.1 Add a user-owned PostgreSQL avatar record with cascade deletion and generate a Drizzle migration; verify migration and deletion with database integration tests.
- [ ] 1.2 Implement verified-session avatar read, replace, and remove endpoints with bounded input, image validation, metadata removal, and no-store responses; test invalid images, size and dimension limits, ownership, authentication, and failures.
- [ ] 1.3 Document avatar persistence, database backup, and migration/rollback considerations; verify the documentation matches the deployment configuration.

## 2. Avatar editing and display

- [ ] 2.1 Add `react-avatar-editor` and build an accessible local crop, preview, and save flow for JPEG, PNG, and WebP files up to 10 MB; test supported and rejected files, cancel, save, and errors.
- [ ] 2.2 Implement custom-avatar display, replacement, and removal with provider-image and initials fallbacks; test persistence after reload, provider restoration, unavailable images, and mutation failures.
- [ ] 2.3 Scope avatar requests and displayed state to the active session; test sign-out, account switching, and delayed responses from previous sessions.
- [ ] 2.4 Verify crop positioning and zoom with keyboard and touch, and verify the editor on small screens; record and address any accessibility or supported-format failures.

## 3. Account settings and password

- [ ] 3.1 Add a verified-session settings route and integrate existing account deletion confirmation and email flow; test direct navigation, unauthenticated access, confirmation, errors, and recipe cleanup.
- [ ] 3.2 Detect whether the user has a credential account and expose password change only when applicable; test social-only and linked-account cases.
- [ ] 3.3 Add password change using Better Auth and existing password rules without revoking other sessions; test correct and incorrect current passwords, policy failures, service errors, and session preservation.

## 4. Signed-in navigation and branding

- [ ] 4.1 Replace the signed-in header with Cookbook branding, the existing appearance selector, and an accessible avatar menu; test settings navigation, sign-out, errors, keyboard interaction, and mobile layout.
- [ ] 4.2 Create a chef-themed SVG for the header and favicon; verify both render at small sizes in light and dark appearances.
- [ ] 4.3 Preserve recipe session isolation and existing appearance behavior through the navigation change; run the affected recipe, authentication, and appearance tests.

## 5. Integration verification

- [ ] 5.1 Exercise upload, crop, removal, provider fallback, password change, account deletion, and sign-out end to end across reloads and account switches.
- [ ] 5.2 Run the project test suite, typecheck, lint, formatting check, and production build; resolve change-related failures.
