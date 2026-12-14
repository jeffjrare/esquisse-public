# Fixture plan for `esq permissions check`

<!-- Test data: these commands are matched against settings rules, never executed. -->

## Phases

### Phase 1 — A runner, a compound step and an unreadable one
- **Verification:**
  - `(auto)` `pnpm test` — the suite passes.
  - `(auto)` `pnpm test src/a.test.ts` — the one file passes.
  - `(auto)` `make lint && make build` — both pass.
  - `(auto)` `cmd-one` `cmd-two` — two code spans, so no single command.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->
