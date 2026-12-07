# Scope each roadmap acceptance verdict to the plan it judged

**Branch:** esq/advance-roadmap-refresh-cli

**Origin:** main

**Reviewed at:** b74978a6c40ba0f1d4655227b1c049a67af1194c

## Context
Corrective plan for the review finding on `advance-roadmap-refresh-cli` (brief `docs/plans/2026-12-06-advance-roadmap-refresh-cli-fixes.brief.md`, row B-209). `esq roadmap refresh` decides whether an entry still owes an `acceptance` judgment with `VERDICT.test(prose)` (`plugin/lib/roadmap.mjs:160`), and that test is entry-wide. Two cases go silent. On an entry covering B-001 and B-002, once B-001's completed plan gets `acceptance unproved: …`, B-002's plan completing later never raises a judgment. The same happens to a follow-up plan on the same row after `acceptance unmet`. The plan-only eviction at `roadmap.mjs:157` has the same flaw: one `acceptance evidenced` evicts an entry even when a second covered plan was never judged. The old Mode B reassessed on every run, so this regression arrived with the unit and must be fixed before it lands. The verdict token is pinned by CONFORMANCE § P-07 (`scripts/check-conformance.sh:156-158`) and written by `/esq:roadmap` Mode B (`plugin/skills/roadmap/SKILL.md:128-129`). Those two and the CLI predicate change together. SPEC § roadmap (line 403, "a complete plan is not an accepted item") is the rule this plan restores; the SPEC text itself is unchanged.

## Goal
Every plan that completes under a roadmap entry gets its own acceptance assessment. The first plan's verdict no longer silences a second item's plan or a follow-up plan. A plan-only entry leaves the roadmap only once every plan it covers is evidenced.

## Done looks like
- On an entry covering B-001 and B-002, after B-001's plan has a verdict, B-002's plan completing makes `esq roadmap refresh` return an `acceptance` judgment for that entry, naming B-002's plan. `/esq:advance` then spawns the roadmap agent to assess it.
- After `acceptance unmet` on a row's first plan, a follow-up plan on the same row completing raises the judgment again, naming the follow-up plan.
- A verdict, once written for a plan, keeps that plan's judgment settled across later runs, a Pri-only change included. The common no-judgment refresh still spends no agent.
- A plan-only entry covering two complete plans is evicted only when both carry `acceptance evidenced` (or `met`).
- The roadmap skill writes, and P-07 pins, the scoped form. An unscoped verdict, such as one kept from an older free-text line, settles nothing, so it is re-judged once and rewritten in the scoped form.

## Approaches considered
1. **Scope each verdict to a plan slug in the prose (chosen):** `acceptance <met|unmet|unproved|evidenced> (<plan-slug>)`, where `<plan-slug>` is the slug the CLI already renders in the facts (`plan <slug> complete`). The CLI computes, per entry, the complete plans that concern an unclosed row (covered plans plus each row's `Planned by` plans) or, for a plan-only entry, every covered plan. A judgment is pending for each such plan with no scoped verdict, and the judgment names those plans. A plan is the unit that completes and triggers the assessment, so the key matches the event exactly. The follow-up-plan case is covered, which a row key cannot cover. Cost: about 30 lines in `roadmap.mjs`, the test updates, and three token lines in P-07 and the skill.
2. **Scope by backlog row (`acceptance unproved (B-001)`).** Rejected. A follow-up plan on the same row after `acceptance unmet` would still be silenced by the row's verdict, which is the second case the brief names. It also gives a plan-only entry no key.
3. **A structurally different alternative: record verdicts outside the prose, in a `**verdicts:**` field or a ledger the CLI writes.** This is a cleaner parse. It loses because it adds an entry field that three readers parse (`roadmapState`, `rankEdges`, status/work) and makes the CLI record a judgment, which crosses `D-cli-owns-structure-model-owns-judgment`. The prose already carries the verdict. Only its scope is missing.

Codex counter-plan: not run (usage limit reached).

## Recommendation
Approach 1, owned by the CLI (`plugin/lib/roadmap.mjs`, ARCHITECTURE § `plugin/bin/esq` + `plugin/lib/`). The boundary stays where `D-roadmap-state-facts-are-the-clis` put it. The CLI reads verdicts and never writes one. Mode B writes the prose.

The contract:
- **Verdict token:** `acceptance (met|unmet|unproved|evidenced) \((<slug>)\)` anywhere in the prose, scanned globally. Several verdicts per entry are allowed, joined by `; `. A parenthesised slug that names none of the entry's plans is ignored. An unscoped `acceptance unproved: …` settles nothing.
- **Concerned plans:** the same set today's predicate already reasons over. For each unclosed covered row (Open, Planned or Needs-decision), these are the complete covered plans plus that row's complete associated plans. For an entry with no rows and no epics whose covered plans are all complete, these are the covered plans.
- **`acceptance` judgment:** raised when some concerned plan has no scoped verdict. Shape: `{ slug, kind: 'acceptance', plans: [<slugs without a verdict>] }` in queue order. An entry with a judgment is still never evicted.
- **Plan-only done:** an entry with no rows and no epics is done when every covered plan is complete and each carries a scoped `met` or `evidenced` verdict. This replaces the entry-wide `/\bacceptance (?:met|evidenced)\b/`.
- **Mode B writing rule:** for each plan the judgment names, write `acceptance unmet (<plan-slug>): <condition>`, `acceptance unproved (<plan-slug>): <missing evidence>` or `acceptance evidenced (<plan-slug>); backlog disposition pending` after the closing marker, leaving every other verdict in place. In a legacy split, a verdict kept from the old line is rewritten in the scoped form when the same answer's `acceptance` judgment names exactly one plan for that entry. Otherwise it is assessed as that judgment asks. Either way the split and the verdict settle in the same pass, so migration buys no extra spawn.
- **Advance:** the spawn message lists `<slug — kind[: plans]>`, so the agent reads only the named plans' evidence.

Reference stack: not applicable (plugin CLI, Node built-ins only). No new dependency or trust boundary.

## Phases

Single-phase plan: the predicate, its tests, the token it reads and the prose that writes it must change together for P-07 to hold.

### Phase 1 — Per-plan acceptance verdicts in the CLI, P-07 and Mode B
- **Goal:** `esq roadmap refresh` raises an `acceptance` judgment for each complete plan whose verdict is missing, and the roadmap skill writes verdicts scoped to the plan they judge.
- **Files touched:** `plugin/lib/roadmap.mjs`, `tests/cli/roadmap-refresh.test.mjs`, `plugin/skills/roadmap/SKILL.md`, `plugin/skills/advance/SKILL.md`, `docs/CONFORMANCE.md`, `scripts/check-conformance.sh`
- **Expertise:** `esq:testing-pitfalls`
- **Tasks:**
  - Task 1.1: fix(roadmap): scope acceptance verdicts to the plan they judge. In `assess`, replace `VERDICT.test(prose)` and the entry-wide met/evidenced test with a global scan that returns `Map<planSlug, verdict>`. Build the concerned-plan set. Return `pending` (the concerned plans with no verdict) and use it both for the judgment and for plan-only done. `refreshRoadmap` pushes `{ slug, kind: 'acceptance', plans: pending }`. Update the module header comment's P-07 sentence. In `tests/cli/roadmap-refresh.test.mjs`:
    - rewrite the existing verdict prose (lines 157, 238, 240) to the scoped form;
    - adjust the three `acceptance` judgment `deepEqual`s to carry `plans`;
    - add these cases:
      - **(a) Two items, two plans.** B-001's plan `alpha` has `acceptance unproved (alpha): …` and B-002's plan `beta` completes. The answer is a judgment with `plans: ['beta']`, the entry is not evicted, and a second run raises it again.
      - **(b) Follow-up plan.** A row's first plan carries `acceptance unmet (alpha): …` and a follow-up plan `alpha-fixes` completes on the same row. The judgment names `['alpha-fixes']`.
      - **(c) Unscoped verdict.** An unscoped `acceptance unproved: …` on a complete plan settles nothing: the judgment names that plan.
      - **(d) Plan-only entry with two plans.** With only one plan `evidenced`, the entry is not evicted and the judgment names the other plan. With both evidenced, it is evicted.
      - **(e) Unknown slug.** A parenthesised slug that names no plan of the entry settles nothing.

    Make each new assertion red once against the old predicate before committing (`esq:testing-pitfalls`).
  - Task 1.2: docs(roadmap): write and pin acceptance verdicts scoped to their plan. Edit three places:
    - **Roadmap skill:** the `acceptance` bullet (SKILL.md:129) writes the three scoped forms of `## Recommendation` for each plan the judgment names. The `legacy` bullet (SKILL.md:128) scopes or re-assesses a kept verdict per the Recommendation. The plan-only eviction sentence reads "with `acceptance evidenced (<plan-slug>)` (or `met`) written for every covered plan".
    - **Advance skill:** the spawn line (SKILL.md:290) lists `<slug — kind[: plans]>`.
    - **P-07:** `docs/CONFORMANCE.md` describes the scoped token and why an unscoped verdict settles nothing. The three `need P-07` needles in `scripts/check-conformance.sh` become `acceptance unmet (<plan-slug>)`, `acceptance unproved (<plan-slug>)` and `acceptance evidenced (<plan-slug>)`, single-line with no apostrophe.

    README is checked and left as is: its `/esq:roadmap` and `/esq:advance` sentences already say the model judges "an item's acceptance once its plan completes", which this change makes true per plan. It documents no token or JSON shape.
- **Verification:**
  - `(auto)` `git grep -nE 'acceptance (met|unmet|unproved|evidenced)[:;]' -- plugin/skills plugin/lib docs/CONFORMANCE.md scripts` — no match. No skill, CLI comment or conformance text still writes or pins an unscoped verdict. Test fixtures and `docs/ROADMAP.md` (whose legacy line is the agent's to split) are outside the scope on purpose.
  - `(auto)` `./scripts/audit.sh` — PASS. It covers conformance P-07 against the edited roadmap skill with the scoped needles, and the CLI product suite. That suite includes `tests/cli/roadmap-refresh.test.mjs` with cases (a)–(e), plus the unchanged `roadmap-shipped` and `projection-state` suites.

## Risks
- **Pre-mortem: the fix costs the saving it was built for.** If the agent writes a slug that differs from the one the CLI renders, for example the dated filename, the judgment never settles and every advance spawns the agent. The writing rule therefore tells the agent to copy the slug from `plan <slug> complete` in the facts. Test case (e) pins that a mismatched slug settles nothing, so the failure shows up as a judgment that keeps coming back rather than as a silent pass.
- **Migration:** every unscoped verdict in an existing roadmap now re-raises its judgment once. In practice these sit only on legacy lines, which already cost the one agent pass, and the legacy rule settles both in that pass. This repo's own `background-acceptance` entry covers a plan missing from this checkout, so it raises no `acceptance` judgment.
- **Outstanding observation, after shipping:** the first real `/esq:advance` in which a second plan completes under an entry that already holds a verdict should show one `esq:roadmap` spawn naming that plan. No paid fixture run is bought to prove it ahead of time.

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-06

**Plan committed at:** a6695dc

**Commits:** 8f102c0, 2dfff44

**Verified:** 2dfff444dda1bd6cf528d32d85dfe6a28ad284ac
- `git grep -nE "acceptance (met|unmet|unproved|evidenced)[:;]" -- plugin/skills plugin/lib docs/CONFORMANCE.md scripts`
- `./scripts/audit.sh`

**What got built:** esq roadmap refresh reads acceptance verdicts scoped to a plan slug, raises an acceptance judgment naming each complete concerned plan with no scoped verdict (judgments now carry plans), and evicts a plan-only entry only when every covered plan carries a scoped met/evidenced; the roadmap skill writes, advance passes on, and P-07 pins the scoped tokens.

**Verification:**
- (auto) git grep -nE "acceptance (met|unmet|unproved|evidenced)[:;]" -- plugin/skills plugin/lib docs/CONFORMANCE.md scripts — no match (exit 1), PASS
- (auto) ./scripts/audit.sh — Clean, 7 checks (product), exit 0, 30 s; conformance 21 clauses incl. the three scoped P-07 needles; product suites incl. roadmap-refresh 27/27 with cases (a)-(e)

**Surprises / decisions made during execution:** - The five new cases were run red once against the old predicate before the fix: each returned no judgment (the entry-wide verdict silenced it) and case (d) evicted the half-evidenced entry.
- B-209 (fix: source, Planned by this plan) was closed Done before this entry, since append-log gates on it and this phase delivered and verified it (66d940d).
- docs/SPEC.md line 403 and plugin/skills/status/SKILL.md keep their unscoped wording: SPEC is unchanged by the plan, and status prints its own report text, not roadmap prose.

**Backlog candidates:** None.

**For Phase 2:** Last phase of the plan: no next phase. Outstanding observation after shipping: the first real /esq:advance where a second plan completes under an entry already holding a verdict should show one esq:roadmap spawn naming that plan.
