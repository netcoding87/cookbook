# Tasks

## 1. Shared appearance

- [x] 1.1 Configure a shared terracotta Chakra palette and update existing green primary actions; verify primary text, hover, and focus contrast in light and dark modes while preserving semantic success and destructive colors.
- [x] 1.2 Add a hydration-safe, accessible system/light/dark selector backed by the existing theme provider and expose it before and after sign-in; add focused tests for the default, selection, persistence, system changes, and session transitions.

## 2. Authentication presentation

- [x] 2.1 Bundle the supplied food image locally and document its replacement path, format, and deployment procedure; verify replacing the asset displays the replacement.
- [x] 2.2 Add the responsive authentication shell for sign-in, registration, and verification; verify the image is right of the form on wide screens, hidden on small screens, and long forms remain usable on short screens.
- [x] 2.3 Preserve email, password, social-provider, and verification interactions and accessible feedback; run focused authentication tests and add regression cases where the new layout introduces behavior.

## 3. Integration verification

- [x] 3.1 Verify the selected theme remains consistent through login, logout, and reload; inspect keyboard access, hydration, and light/dark layouts at desktop and mobile widths.
- [x] 3.2 Run the applicable test suite, typecheck, lint, formatting check, and production build; resolve regressions introduced by the change.
