# Tasks

## 1. Local recipe seeding

- [x] 1.1 Move the seed implementation and focused tests from the reading-view worktree into this worktree; verify ten samples, per-user identities, repeat runs, restoration, and ownership conflicts with the tests.
- [x] 1.2 Add the local-only CLI and package script; verify argument and URL rejection, successful counts, atomic rollback, and credential-safe error reporting with focused tests and a local PostgreSQL run.
- [x] 1.3 Document the optional command after migrations in getting started, including registration for a fresh database; verify the documented steps and command match the implementation.
- [x] 1.4 Remove only seed-related files and edits from the reading-view worktree; verify its reading-view changes and the unrelated `TODOS.md` remain intact.
- [x] 1.5 Add varied sample details without images, retaining stable keys and preserving existing seeded recipes; verify representative populated and absent values.

## 2. Integration verification

- [x] 2.1 Run applicable tests, typecheck, lint, formatting, build, and strict OpenSpec validation; verify both worktrees are independently scoped.
