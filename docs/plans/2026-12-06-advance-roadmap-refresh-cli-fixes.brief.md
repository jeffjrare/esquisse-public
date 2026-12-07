# Fixes brief: Advance refreshes the roadmap through the CLI, spawning an agent only for a judgment

Source: /esq:review on advance-roadmap-refresh-cli, 2026-12-06
Reviewed at: 7ff9ab4

## 🟡 Needs a plan
Substantive — route through /esq:plan → /esq:build.
- One acceptance verdict silences every later item in the entry: `VERDICT.test(prose)` is entry-wide, so on an entry covering B-001 and B-002, once B-001's completed plan gets `acceptance unproved: …`, B-002's plan completing later raises no `acceptance` judgment ever again; its acceptance is never assessed and the stale verdict stays until both rows are closed by hand (the old Mode B reassessed on every run). The same holds for a follow-up plan on the same row after an `acceptance unmet` verdict. — `plugin/lib/roadmap.mjs:160` — why it needs planning: verdicts must be scoped to an item (or a plan) in the prose, which changes the token shape P-07 pins, the roadmap skill's Mode B writing rule and the CLI predicate together.

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
