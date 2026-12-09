# Tasks

## 1. Error presentation

- [ ] 1.1 Add or adapt a shared error presentation and the three local illustration categories; verify responsive page and compact section layouts, optional actions, keyboard access, and alert semantics with focused tests.
- [ ] 1.2 Apply the presentation and contextual retry actions to recipe, shared-recipe, session, About, password-settings, and invalid recovery-link failures; test repeated failures, unaffected sections, and preservation of existing unavailable-share behavior.
- [ ] 1.3 Add compact fallbacks for failed recipe images and retain the avatar fallback chain; test failed and intentionally absent images without replacing usable page content.

## 2. Route and shell boundaries

- [ ] 2.1 Configure router error and not-found presentations with appropriate recovery actions; test rendering failures, unknown routes, and safe diagnostic output.
- [ ] 2.2 Protect the outer provider with a fallback independent of Chakra; test a client-side provider failure and verify the fallback and recovery remain usable.
- [ ] 2.3 Ensure application-provided recovery does not discard an unsaved draft without warning; test cancellation and targeted retries.

## 3. Read-only synchronization recovery

- [ ] 3.1 Track confirmed synchronized recipe data and stream status within the current session scope; test initial failure, successful empty synchronization, recovery, pending optimistic mutations, disposal, and delayed events from an old session.
- [ ] 3.2 Show already synchronized recipes and details with a stale-data warning during a stream failure, without requiring a fresh detail request; test filtering, missing recipes, image failures, and automatic recovery.
- [ ] 3.3 Preserve the verified-session privacy boundary and draft state during session revalidation and account changes; test offline, failed verification, and session replacement.
- [ ] 3.4 Guard recipe creation, new edit sessions, deletion, and sharing changes at the UI and mutation entry points during synchronization failure; test direct routes, stale handlers, open dialogs, and in-flight requests.
- [ ] 3.5 Keep an existing draft locally editable while saving is disabled, then allow an explicit save after recovery with the existing revision check; test draft retention, no automatic submission, and conflicts.

## 4. Integration verification

- [ ] 4.1 Verify the failure and recovery flows across authenticated and shared routes, including keyboard use, responsive layouts, and safe handling of share tokens.
- [ ] 4.2 Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run build`; resolve regressions caused by the change.
- [ ] 4.3 Update README and agent documentation if implementation changes architecture, dependencies, commands, or conventions; verify documented behavior matches the implementation.
