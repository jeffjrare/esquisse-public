# Fixes brief: Advance refreshes the roadmap through the CLI, spawning an agent only for a judgment

Source: /esq:review on advance-roadmap-refresh-cli, 2026-12-06
Reviewed at: 7ff9ab4

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A plan-only entry can never leave the roadmap: `done` requires a covered B-ID or epic, so once its plan completes and Mode B writes `acceptance evidenced` (or `met`), the entry rolls up `not started` on every refresh, is never evicted, and blocks every entry whose `needs:` names it; `/esq:sweep`, which Mode B offers, has no row to close. Before this change such an entry evicted on completion. — `plugin/lib/roadmap.mjs:159` — fix: `const done = settled && (rows.length + epics > 0 || (covered.length > 0 && /\bacceptance (?:met|evidenced)\b/.test(prose)));`, add a test (plan-only cover, complete plan, `acceptance evidenced` prose → evicted, dependent no longer blocked; `acceptance unproved` → kept), and in `plugin/skills/roadmap/SKILL.md:129` say that a plan-only entry with evidenced acceptance is evicted by the second `--write` rather than handed to `/esq:sweep` — verify: `node --test tests/cli/roadmap-refresh.test.mjs`
- A first refresh that creates `## Shipped` keeps every eviction: the creation branch of `addShipped` returns before the five-line trim, so six or more done entries evicted on a roadmap with no Shipped section leave an over-long tail that later no-op refreshes never trim (the contract says only the five newest are kept). — `plugin/lib/roadmap.mjs:197` — fix: create the section with its comment line and fall through to the shared insert-and-trim path instead of returning, and add a test (seven evictions, no Shipped section → five lines) — verify: `node --test tests/cli/roadmap-refresh.test.mjs`

## 🟡 Needs a plan
Substantive — route through /esq:plan → /esq:build.
- One acceptance verdict silences every later item in the entry: `VERDICT.test(prose)` is entry-wide, so on an entry covering B-001 and B-002, once B-001's completed plan gets `acceptance unproved: …`, B-002's plan completing later raises no `acceptance` judgment ever again; its acceptance is never assessed and the stale verdict stays until both rows are closed by hand (the old Mode B reassessed on every run). The same holds for a follow-up plan on the same row after an `acceptance unmet` verdict. — `plugin/lib/roadmap.mjs:160` — why it needs planning: verdicts must be scoped to an item (or a plan) in the prose, which changes the token shape P-07 pins, the roadmap skill's Mode B writing rule and the CLI predicate together.

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
