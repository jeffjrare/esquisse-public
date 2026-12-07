# Advance refreshes the roadmap through the CLI, spawning an agent only for a judgment

**Branch:** esq/advance-roadmap-refresh-cli

**Origin:** main

## Context
B-193: at the end of every walk that changed a status or wrote a plan, `/esq:advance` (`plugin/skills/advance/SKILL.md § Refresh the roadmap`) spawns one Opus `esq:roadmap` agent to run Mode B, which rewrites each `**state:** <!-- GENERATED -->` line and moves done entries to `## Shipped`. Observed on events-tracker 2026-10-20: one line changed, about a minute and a whole Opus agent spent. Nearly all of Mode B's refresh is mechanical (`plugin/skills/roadmap/SKILL.md § Mode B`): per-row Status/Pri from the backlog, `Planned (on <branch>)` from in-flight units, plan state from its log, epic Status, the done/blocked/in-flight rollup, the five-line Shipped eviction, missing-reference and contradiction reports, the re-derive notice. The CLI already holds every input (`roadmapState`, `inFlightUnits`, `nextPhase`, `epicState`, `shippedSinceDerive` in `plugin/lib/cli.mjs`), but no verb writes the roadmap. What stays judgment: the `parked — <reason>; resume when …` prose, item acceptance on a complete plan, and the split of today's free-prose state lines into facts and prose. SPEC § `/esq:advance` ("Refreshes the roadmap itself if anything changed") and § `/esq:roadmap` describe behaviour this plan keeps. ARCHITECTURE's `docs/` table names `/esq:roadmap` as ROADMAP.md's only writer. This plan moves that write into the CLI, which both skills call (recorded in DECISIONS).

## Goal
A user who runs `/esq:advance` gets a refreshed roadmap state, with shipped entries evicted, from one deterministic CLI call and one commit. The run spends an Opus agent only when an entry needs a real judgment: a legacy state line to split, or the acceptance of an item whose plan just completed. The owner's run gets cheaper and shorter with the same roadmap.

## Done looks like
- An advance walk that closes or plans items ends with `docs/ROADMAP.md`'s state lines rewritten and done entries moved to `## Shipped`, committed as `roadmap: refresh state (…)`, and no `esq:roadmap` subagent spawned when no judgment remains.
- On every entry that stays in its horizon, each `parked — …` reason and restart condition, each acceptance verdict and each durable field (`covers`, `why now`, `needs`, `unblocks`, `acceptance`, lens, header) is byte-identical after the refresh. A done entry evicted to `## Shipped` keeps only its Shipped line, as it does today.
- When a judgment does remain, advance spawns exactly one roadmap agent and tells it which entries need what. That agent settles only those entries and commits once.
- `/esq:roadmap` (bare, `plan`, edits) refreshes state through the same CLI verb, so the two callers cannot disagree on a rollup.
- A refresh that changes nothing writes nothing and commits nothing.

## Approaches considered
1. **CLI verb `esq roadmap refresh [--write] [--date]` with a bounded GENERATED segment (chosen).** The state line becomes `**state:** <!-- GENERATED --> <facts> <!-- /GENERATED --> <prose>`. The CLI rewrites only the span between the markers and moves done entries to Shipped. It returns `judgments[]` for what it cannot settle. Advance commits a judgment-free refresh itself and spawns the agent otherwise. Roadmap Modes A/B/C call the same verb. User benefit: no agent on the common path, and one rollup implementation. Cost: one CLI module of about 300 lines with tests, plus edits to two skills. Limitation: an existing free-prose line has no boundary, so the first refresh in each project hands its legacy lines to the agent once.
2. **Keep the agent and make it cheaper (a Sonnet/Haiku spawn or a slimmer prompt).** Rejected. The rollup would still be re-derived by a model on every run (CLAUDE.md rule 3), and only the price would change.
3. **A structurally different alternative: separate `**parked:**` and `**assessment:**` fields beside a fully generated `state:` line.** This is cleaner to parse. It loses because it changes the entry schema three readers parse (`roadmapState`, `rankEdges`, status/work), and every existing roadmap would need a field migration. The in-line marker keeps the one-field shape and degrades legibly: Markdown hides the comments.

Codex's blind counter-plan reached the same structure: one CLI verb, a bounded GENERATED span, judgments returned, advance branching on them. Two of its proposals were merged: refusing an unsupported layout without rewriting it, and stable same-day Shipped ordering.

## Recommendation
Approach 1. The owning component is the CLI (`plugin/lib/`, ARCHITECTURE § `plugin/bin/esq` + `plugin/lib/`): structure, cells and invariants are the CLI's (`D-cli-owns-structure-model-owns-judgment`). The boundary not to cross: the CLI never writes prose, never reorders, never promotes, never decides acceptance. It reports a judgment instead.

The verb's contract:
- **Inputs read once:** `docs/ROADMAP.md`, the backlog table (Status, Pri and Source per ID), `inFlightUnits` (a `planned` ID renders `Planned (on <branch>)`), each covered row's associated local plan (the slugs `unitPromisedSlugs` reads from its Source cell, resolved among `docs/plans/`; this association is the only plan link a B-ID-only entry has), each covered plan's state via `nextPhase`/`planStanding` (`complete`, `in progress k/n`, `paused (phase k)`, `not started`, `missing`, `invalid`), and each covered epic's `**Status:**`.
- **Facts span, rendered deterministically:** `<rollup> — <ref facts joined by "; ">`. Rollup rules, in order:
  - `done`: every covered reference is settled (row Done/Dropped, plan complete, epic Done/Dropped), none is missing, and the entry covers at least one B-ID or epic.
  - `blocked`: a covered Needs-decision row, or a `needs:` target still in Now/Next/Later that this pass did not roll up done.
  - `parked`: the prose holds `parked — `.
  - `paused`: a covered plan is paused.
  - `in flight`: a covered plan has logged phases but is not complete.
  - `planned`: a covered row is Planned.
  - `not started`: everything else.
- **Prose:** the text after `<!-- /GENERATED -->` is kept byte-for-byte.
- **Eviction:** a `done` entry leaves its horizon and becomes `- <date> · <slug> — <covered B-IDs, else covers> (done)` at the top of `## Shipped`, in queue order when several evict in one pass. The section is created when absent. Only the five newest lines are kept.
- **`judgments[]`, the only reason to spawn:**
  - `legacy`: a state line carrying text after `<!-- GENERATED -->` but no closing marker. The CLI leaves that line untouched and returns the facts it would write.
  - `acceptance`: an entry with an unclosed covered row (Open/Planned/Needs-decision) and a complete plan (covered, or associated with that row), whose prose carries no acceptance verdict (`acceptance met`, `acceptance unmet`, `acceptance unproved`, `acceptance evidenced`, the tokens Mode B already writes). This also applies to a complete plan-only cover, which is never auto-done. The judgment is pending until the prose holds a verdict, so an interrupted pass re-raises it, and a Pri-only change never reopens a written verdict.

  An entry with a judgment is never evicted in that pass.
- **Reports, never acted on:** `missing` (`B-NNN not found`, `needs: <slug> not found`), `contradictions` (a needs target below its dependent, a blocked Now entry), `blocked` count, `evicted`, `nowEmpty`, `rederive` (`sinceDerive ?? retained` + evictions ≥ 3, exactly as Mode B counts it today), `changed`, and `subject` (`roadmap: refresh state (<n> refreshed, <m> evicted>)`).
- **Write behaviour:** `--write` calls `atomicWrite` once, and only when the rendered bytes differ from the file's. It never commits. Without it the verb is read-only. A file with no `## Now`/`## Next`/`## Later` heading is refused without rewriting it (exit 2).

The advance flow: run `esq roadmap refresh`, then branch.
- No change and no judgment: report `○ roadmap unchanged`.
- A change and no judgment: run `esq roadmap refresh --write && git add docs/ROADMAP.md && git commit -m "<subject>"`.
- Any judgment: spawn the existing `esq:roadmap` agent once, naming the judged entries.

Roadmap Modes A and C run, in order: durable write, backlog placement (which may realign Pri), `esq roadmap refresh --write`, one commit, so the committed facts already carry the placed priorities. That agent's Mode B calls `--write` itself, settles the judgments (splitting legacy lines into the marker form, writing the acceptance prose) and makes the one commit. Reference stack: not applicable (plugin CLI, Node built-ins only).

## Phases

### Phase 1 — `esq roadmap refresh`: deterministic facts, eviction and judgments
- **Goal:** the CLI computes and, with `--write`, writes every generated state span and the Shipped eviction, keeping prose byte-identical and returning the judgments it cannot settle.
- **Files touched:** `plugin/lib/roadmap.mjs` (new: parse, facts, rollup, eviction, render), `plugin/lib/cli.mjs` (dispatch `roadmap refresh`, usage line, export the existing helpers it needs: `backlogTable`/`backlogRows`, `inFlightUnits`, `shippedSinceDerive`, plan-state reading), `tests/cli/roadmap-refresh.test.mjs` (new), `tests/cli/fixtures/` (only if a fixture file is clearer than inline text), `docs/CONFORMANCE.md` (scenario P-07), `scripts/check-conformance.sh` (P-07 clause).
- **Tasks:**
  - Task 1.1: feat(cli): add `esq roadmap refresh` to derive the state facts, roll up and evict done entries. Implement the contract in `## Recommendation`: read-only by default, `--write` atomic, `--date YYYY-MM-DD` defaulting to today (UTC, as elsewhere in `cli.mjs`), and a refusal on a missing-horizon layout. Tests in real throwaway git repos (as `tests/cli/roadmap-shipped.test.mjs` does) must cover:
    - mixed covers (B-ID + plan + epic);
    - the `Planned (on <branch>)` in-flight override;
    - a paused plan;
    - an active epic that keeps an entry open;
    - an unknown B-ID and a dangling `needs:` (retained and reported);
    - a needs target rolled up done in the same pass that no longer blocks its dependent;
    - a plan complete with an open row, which yields an `acceptance` judgment and no eviction, and again on a second run while the prose has no verdict;
    - the same entry with `acceptance unproved: …` prose, which yields no judgment, including after a Pri-only change;
    - a B-ID-only entry whose row's Source names a local plan that is complete, which yields `acceptance`;
    - a plan-only cover just completed, which yields `acceptance` and is not done;
    - a legacy line, which is left byte-identical and yields `legacy` with the would-be facts;
    - an empty `<!-- GENERATED -->` line, filled with no judgment;
    - `parked — …` prose, which stays byte-identical with rollup `parked`;
    - the `**acceptance:**`, `why now` and lens lines, which stay byte-identical;
    - seven evictions in one pass, which keep the five newest in queue order;
    - a second run, which reports `changed: false`, leaves the file byte-identical and its mtime unchanged (no rename);
    - `rederive` counted with `sinceDerive` both `0` and `null`;
    - no commit created by the verb (HEAD unchanged).
  - Task 1.2: docs(conformance): add P-07 for the GENERATED span, the `parked — ` token and the acceptance-verdict tokens. `/esq:roadmap`'s template writes `**state:** <!-- GENERATED -->` (empty, which the CLI fills without judgment, so the template keeps that shape and the closing marker is written by the CLI alone), and its prose writes `parked — ` and `acceptance met|unmet|unproved|evidenced`. `esq roadmap refresh` locates the span, the parked rollup and a settled acceptance by these. Add the matching clause to `check-conformance.sh` (single-line needles, no apostrophe; see the script header).
- **Verification:**
  - `(auto)` `node --test tests/cli/roadmap-refresh.test.mjs tests/cli/roadmap-shipped.test.mjs tests/cli/projection-state.test.mjs` — the new refresh suite passes, and the existing Shipped-count and `esq state` roadmap projections are unchanged.
  - `(auto)` `scripts/check-conformance.sh plugin/skills` — exit 0, with P-07 among the clauses evaluated.

### Phase 2 — Advance and roadmap route their refresh through the CLI
- **Goal:** `/esq:advance` commits a judgment-free refresh itself and spawns the roadmap agent only for judgments, and `/esq:roadmap` Modes A/B/C use the same verb instead of re-deriving the rollup in prose.
- **Files touched:** `plugin/skills/advance/SKILL.md` (§ Refresh the roadmap, the `✔ roadmap` report line, § Constraints "Orchestrate only" naming this one CLI write and commit), `plugin/skills/roadmap/SKILL.md` (File contract: the closing marker and the CLI owning the span; Mode B: call `esq roadmap refresh --write`, then settle only `judgments` and relay its reports, keeping the parked, acceptance, deferral-writing and output rules; Mode A/C: "reuse these refresh rules" becomes durable write → placement → the same call → one commit; Template: the `state:` line keeps `**state:** <!-- GENERATED -->`, and the "Nothing else writes this file" sentence names `esq roadmap refresh` as the writer of the span and the Shipped tail), `plugin/skills/status/SKILL.md` (only if its `roadmap.head.state` row needs the closing marker named), `README.md` (the `/esq:advance` paragraph and the bare `/esq:roadmap` sentence).
- **Tasks:**
  - Task 2.1: feat(roadmap): Mode B refreshes through `esq roadmap refresh` and judges only what it returns. Delete the prose rollup rules the CLI now owns, keeping each judgment rule (parked, acceptance, a user-stated deferral, next action). Legacy judgment: rewrite that line as `<!-- GENERATED --> <the CLI's facts> <!-- /GENERATED --> <the prose that is not a fact>`, where prose means parked, acceptance and causes; a stale fact is dropped, never kept as prose. Then run the verb again with `--write` in the same pass so the facts are canonical. One commit as today.
  - Task 2.2: feat(advance): the end-of-walk refresh runs the CLI and spawns `esq:roadmap` only when `judgments` is non-empty. Use the three branches from `## Recommendation`. The spawn message names each judged slug and its kind as the reading hint. Relay `contradictions` and `rederive` as today. README's `/esq:advance` paragraph says the refresh costs no agent unless an entry needs judgment, in the same commit.
- **Verification:**
  - `(auto)` `grep -c "esq roadmap refresh" plugin/skills/advance/SKILL.md plugin/skills/roadmap/SKILL.md README.md` — every file counts at least 1: both callers and the user doc name the one verb.
  - `(auto)` `./scripts/audit.sh` — PASS. It covers structure, plugin package and guards (the roadmap stays orchestrator-invoked), conformance P-07 against the edited roadmap template, and the CLI/hooks/audit product suites, the refresh suite included.

## Risks
- **Pre-mortem: the agent still spawns on most runs.** Every existing roadmap starts with legacy lines; this repo's own five Later entries are all free prose. The first refresh per project therefore buys the agent once, and only a later run shows the saving. Task 2.1's legacy split re-runs `--write` in the same pass, so after that run the file is in marker form and the next advance spends nothing. If the `acceptance` predicate is too broad, the saving never materializes. It fires only while an open row on a complete plan has no written verdict; once Mode B writes one, it stays silent (Task 1.1 has the negative case).
- **False eviction is the costliest regression:** a plan-only cover, or a complete plan with an open row, must never evict. Both are pinned in Task 1.1.
- **Legacy splitting can lose a restart condition.** Task 2.1 drops only text that restates a fact the CLI now renders. Anything else stays as prose.
- **Outstanding observation, after shipping:** the next real `/esq:advance` run that changes a status should show `✔ roadmap` with no `esq:roadmap` subagent in its transcript (or exactly one, on its first legacy pass). No paid fixture run is bought to prove this ahead of time.

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-06

**Plan committed at:** 95db52d

**Commits:** 21b4eda, 7afa1ae

**Verified:** 7afa1ae9b7f019b1a8d7537f3f4b5a9c2224f65e
- `node --test tests/cli/roadmap-refresh.test.mjs tests/cli/roadmap-shipped.test.mjs tests/cli/projection-state.test.mjs`
- `scripts/check-conformance.sh plugin/skills`

**What got built:** `esq roadmap refresh [--write] [--date]` (plugin/lib/roadmap.mjs, pure render; cli.mjs gathers backlog, in-flight, plan, epic and Shipped sources) rewrites each `<!-- GENERATED --> … <!-- /GENERATED -->` state span, rolls entries up, evicts done ones to `## Shipped` and returns `legacy`/`acceptance` judgments it will not settle; P-07 pins the tokens it reads.

**Verification:**
- (auto) node --test tests/cli/roadmap-refresh.test.mjs tests/cli/roadmap-shipped.test.mjs tests/cli/projection-state.test.mjs — 33 pass, 0 fail (1.9 s)
- (auto) scripts/check-conformance.sh plugin/skills — exit 0, 8 scenarios, 21 clauses (P-07's five among them); a copy with `acceptance unproved` renamed reds on P-07
- (extra, blast radius: cli.mjs is shared) node --test tests/cli/*.test.mjs — 515 pass, 0 fail (17.5 s)
- Mutation check on the new assertions: disabling the acceptance predicate, the plan-only done exclusion and the same-pass needs release turned tests 6, 7, 9, 10 red; source restored byte-identical

**Decided for you:**
- architecture: roadmap.mjs is pure (text + sources in, text + reports out) and `roadmapRefresh` in cli.mjs gathers the sources, instead of roadmap.mjs importing exported cli.mjs helpers — no circular import, and the render is testable without git — undo: move the source gathering from `roadmapRefresh` (plugin/lib/cli.mjs) into plugin/lib/roadmap.mjs and export the helpers
- product: a plan associated with a row through `Planned by` is rendered and counted (pause, progress, acceptance) only while that row is unclosed, and a missing associated plan renders `plan <slug> missing` without entering `missing[]` — a closed row's plan is history — undo: drop the `UNCLOSED.has(status)` guard in `assess` (plugin/lib/roadmap.mjs)
- product: an entry with no `**state:**` line, or one with no GENERATED marker, is returned as a `legacy` judgment rather than given a line by the CLI — the CLI never writes structure the template did not — undo: insert a bare state line in `refreshRoadmap` for `stateLine === null`

**Surprises / decisions made during execution:** - `acceptance met` is one of the four verdict tokens the CLI reads, but no skill writes it today, so P-07 pins only `acceptance unmet|unproved|evidenced` and its prose says so; Phase 2's roadmap edit may add it.
- The plan's `subject` shape had a stray `>`; the verb answers `roadmap: refresh state (<n> refreshed, <m> evicted)`.
- `rederive` is answered as `{shipped, notice}` (the count and whether it reaches 3) rather than a bare boolean, so the skill can print the count.
- Shipped is trimmed to five only when this pass inserts, so an over-long tail a human wrote is not rewritten by an otherwise no-op refresh.
- On this repo's own roadmap the verb answers five `legacy` judgments and `changed: false`, as the plan's pre-mortem predicted.

**Backlog candidates:** None.

**For Phase 2:** 1. `esq roadmap refresh` answers `{file, written, changed, refreshed, evicted[{slug,line}], judgments[{slug,kind,facts?}], missing[{slug,message}], contradictions[{slug,message}], blocked, nowEmpty, rederive{shipped,notice}, subject, entries[{slug,horizon,rollup}]}`; `--write` never commits, so the caller chains `git add docs/ROADMAP.md && git commit -m "<subject>"`.
2. A legacy line's split must produce `**state:** <!-- GENERATED --> <facts> <!-- /GENERATED --> <prose>`, with a single space before the prose kept as part of the prose; re-running `--write` then makes the facts canonical.
3. P-07 pins `**state:** <!-- GENERATED -->`, `parked — ` and three acceptance tokens in plugin/skills/roadmap/SKILL.md, so the Mode B rewrite must keep them (the template line especially).

### Phase 2 — completed 2026-12-06

**Plan committed at:** c868709

**Commits:** df42b73, ee1bd3a

**Verified:** ee1bd3a50447d0576fee5b85db620d30da9601be
- `grep -c "esq roadmap refresh" plugin/skills/advance/SKILL.md plugin/skills/roadmap/SKILL.md README.md`
- `./scripts/audit.sh`

**What got built:** `/esq:roadmap` Mode B now runs `esq roadmap refresh --write` and settles only the `legacy` and `acceptance` judgments it returns (Modes A and C run the same verb after placement), and `/esq:advance` commits a judgment-free refresh itself, spawning `esq:roadmap` only when judgments remain; README's bare `/esq:roadmap` sentence and `/esq:advance` paragraph say so.

**Verification:**
- (auto) grep -c "esq roadmap refresh" plugin/skills/advance/SKILL.md plugin/skills/roadmap/SKILL.md README.md — 4, 7, 2: every file at least 1
- (auto) ./scripts/audit.sh — PASS, Clean — 7 checks (structure, package, no push, conformance 8 scenarios / 21 clauses with P-07, version, bounded runner, product suites) in 31 s

**Surprises / decisions made during execution:** - `plugin/skills/status/SKILL.md` left unchanged: `esq state` strips every `<!-- … -->` comment from a state line, so its `roadmap.head.state` row already holds for the closing marker.
- `acceptance met` was not added to the roadmap skill's prose: the skill keeps writing only `unmet|unproved|evidenced`, matching P-07.
- Mode B's read list drops the per-plan and per-epic reads the CLI now does; it reads detail only for an `acceptance` judgment.
- `/esq:advance`'s "Orchestrate only" constraint now names its one commit of its own: the CLI-written `roadmap: refresh state` commit.
- `docs/ARCHITECTURE.md`'s `docs/` table still names `/esq:roadmap` as ROADMAP.md's only writer; that file is `/esq:arch`'s to refresh, so this phase left it (the decision is already D-roadmap-state-facts-are-the-clis).

**Backlog candidates:** None.

**For Phase 3:** Last phase: the plan is complete. Run `/esq:review docs/plans/2026-12-06-advance-roadmap-refresh-cli.md`, then `/esq:arch` to refresh the ROADMAP.md writer row before landing. The first real `/esq:advance` on a free-prose roadmap spawns the roadmap agent once for the legacy split; later runs should spawn none.
