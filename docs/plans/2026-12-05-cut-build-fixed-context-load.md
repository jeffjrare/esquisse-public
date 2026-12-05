# Cut /esq:build's fixed context load

**Branch:** esq/cut-build-fixed-context-load

**Origin:** main

**Reviewed at:** 29ca3049521c6a2d6f8b1f5627b9533bd64c76e3

## Context
B-206: on the last real-project build cycle (one UI phase, 3 task commits), `/esq:build` paid ~60k tokens of fixed load before it read a line of source, then carried it on every turn: context 37k → 97k before the first source read, ~600k eq per task commit against 150–360k measured in 2026-09. The load is SKILL.md (52 KB, out of this plan), a 23 KB preflight JSON, and ~70 KB of references and expertise read whole in the working-set turn: `manual-verification.md` 18 KB (loaded under "Conditional references" for any phase naming a `(manual)` step, long before the walk), `esq:visual-craft` 21 KB, `esq:motion-and-states` 11 KB, `esq:i18n-fr-en` 10 KB, `esq:testing-pitfalls` 7 KB. Today `esq next-phase --preflight` returns every `branch check` inventory (`unit`, `coverage`, `destination`, `owners`…) on a non-refused run, though build reads only the verdict and branch name there and recomputes `unit.open` with its own `esq branch check` before logging; its `expertise` entries carry absolute `file` paths that build reads whole.

## Goal
A user running `/esq:build` (directly or under autopilot) gets the same phase delivered for less plan usage, because build loads observation knowledge at the walk that uses it, reads expertise by section, and receives a preflight holding only what it reads. Developer-tooling cost: no screen changes; the gain is plan usage per shipped commit on every future build.

## Done looks like
- A fresh build of a UI phase reaches its first source read without `manual-verification.md`, `esq:visual-craft` or any whole expertise module in context; it loads `manual-verification.md` (and, when the preflight returned `esq:visual-craft`, the sections of it the look judges against) at the walk — the observation every phase rendering UI runs, `(manual)` steps or not — and a paused phase loads the same before resolving the pause.
- Every other matched expertise module reaches build as the sections it chose (`esq expertise read`), never the whole file, and no single output is persisted by Claude Code for size.
- `esq next-phase --preflight` on a non-refused plan answers no `unit`, `coverage`, `destination`, `owners`, `landed`, `removed` or `onward` key, and no expertise `file`/`matched`; a refusal still answers the full `branch` verdict `refuse-a-branch.md` reads, and no plan text.
- **Unproved at completion, observed after release on the next real-project build cycle:** the load order of the two bullets above (read from the build worker's transcript: which references and sections it read, and when), context at the build worker's first source read and eq tokens per task commit (same weighting as the B-206 baseline: in + cw×1.25 + cr×0.1 + out×5). Rule, stated before spending: the edit can only lower what is loaded before the first source read, so **keep** if that context falls below 80k (baseline 97k); eq/commit is reported beside it and never reverts on its own (phase size and the manual walk vary between cycles). **Revert one change only** if that run shows a defect it can cause: a walk that observed before loading `manual-verification.md`, or a review finding that cites a rule from a section build did not read. Disposition of B-206: target met → Done; missed → Open naming the next lever (the 52 KB SKILL.md, or the completed phases' text in `context.sections.plan`); no lever left → Done with the measured figure.

## Approaches considered
- **Load at the point of use, by section, with a build-shaped preflight (chosen).** The CLI supplies a compact section index per matched module and a new `esq expertise read <id> <section…>`; build picks sections and loads observation guidance at the walk. Cost: one new read-only subcommand reusing `parseSections` (already in `markdown.mjs`, shared with `esq projection read`), one preflight projection, prose moves in build. Limit: section choice is the model's and can miss a cross-referenced rule; id 0 (each module's preamble with its staleness and precedence rules) is always read.
- **Structural alternative: split each large module into smaller files, or tag sections with a `**Read at:**` phase in the module.** Loses: it rewrites 23 modules' format (`docs/CONFORMANCE.md` E-01, `check-plugin.sh`) for a judgment the model makes better from headings, and moves relevance into a second rule engine guessing from filenames.
- Codex's blind counter-plan proposed the same structure (CLI gives section boundaries, build decides which and when) and added two points kept below: the session hook's "read a module's file" line would reinstate whole reads, and ui.md's "Then look at it" must move to the same boundary.

## Recommendation
The first approach, in one phase: the preflight's new shape and build's prose that reads it are one seam, so they ship together.
- `esq expertise read <esq:name|name> [<id>…]` answers `{ id, asOf, ageDays, stale, sections: [{ id, heading, from, to, text }] }`; id 0 is the preamble — frontmatter, the `#` title and everything before the first `##` (the As-of, Paths and precedence lines) — and ids 1… number the `##`/`###` sections in order, so the module's own `#` title is never a whole-file section (`parseSections` would make it one); no ids → the whole module as one entry (as `esq projection read`); an unknown id or module refuses naming the valid range, never falls back. No spill: the largest module (21 KB) is under the 24 KB inline budget. It lives in `plugin/lib/expertise.mjs` (which may import `markdown.mjs`, never `cli.mjs`, so the hook can still load it).
- The preflight's expertise entries become `{ id, ageDays, stale, named?, sections: [{ id, level, heading, bytes }] }`; `esq expertise match` (plan, review, ui, the hook) keeps its current answer.
- Non-refused preflight `branch` becomes `{ verdict, branch, recorded, refuse, reason }`; the refusal answer is unchanged.
- Build: "Conditional references" keeps `ui.md` only; `manual-verification.md` loads where "Observe the `(manual)` steps" already says "load it now if…", and at a pause. `esq:visual-craft`, when the preflight returned it (matched or named, as today), is read at the walk, its chosen sections only; a phase it did not match does not load it, as today. Every other module is read in the working-set turn as `esq expertise read` calls, one per module, in parallel, id 0 always included.
- No `DECISIONS.md` entry: the plan records these choices and nothing outside build consumes the new shape yet.

## Phases

Single phase: the CLI answer and the build prose that consumes it are one seam.

### Phase 1 — Build loads knowledge where it uses it
- **Goal:** build's preflight and working-set turn carry only what the phase reads, and observation knowledge loads at the walk.
- **Files touched:** `plugin/lib/expertise.mjs`, `plugin/lib/cli.mjs`, `tests/cli/expertise.test.mjs`, `tests/cli/esq.test.mjs`, `README.md`, `plugin/skills/build/SKILL.md`, `plugin/skills/build/references/ui.md`, `plugin/skills/build/references/manual-verification.md`, `plugin/scripts/session-expertise.mjs`, `tests/hooks/session-expertise.test.mjs`
- **Expertise:** `esq:testing-pitfalls`
- **Tasks:**
  - Task 1.1: feat(expertise): `esq expertise read` answers a module's chosen sections — `expertiseRead` and a `sections` outline option in `expertise.mjs` built on `parseSections`; dispatch and usage string in `cli.mjs`; tests: one section excludes its siblings, a parent includes its children once, id 0 is the preamble through the line before the first `##` and the `#` title is no section, a fenced `#` line is not a heading, unknown id and unknown module refuse, bare `name` and `esq:name` both resolve; README's expertise paragraph names the command.
  - Task 1.2: feat(next-phase): the preflight answers only the keys build reads — the non-refused `branch` projection and the compact expertise entries with their section index; refusal unchanged; `tests/cli/esq.test.mjs` asserts the absent keys and that `context` still equals `--context`'s, `tests/cli/expertise.test.mjs`'s preflight case asserts `sections` instead of `matched`; build SKILL.md steps 3, 5 and 6 read the new shape (working set: `esq expertise read` per module, parallel, id 0 plus the sections the tasks bear on; `esq:visual-craft` deferred to the walk).
  - Task 1.3: feat(build): manual-verification and visual-craft load at the walk — drop the `(manual)` bullet from "Conditional references" (the walk and the pause keep their named loads), point ui.md's "Then look at it" at the walk and make that walk run for every phase rendering UI, `(manual)` steps or not, with `manual-verification.md` and the probe loaded first; put the `esq:visual-craft` section read inside `manual-verification.md`'s "Observe the `(manual)` steps", so the fresh walk and "Resolve a paused phase" both reach it; correct `manual-verification.md`'s `loaded-at` comments to the loads that remain.
  - Task 1.4: feat(hook): the session note points at section reads — `expertiseHeader` says to read the sections of a module bearing on a change (`esq expertise read`), within `HEADER_MAX`; its test still bounds the length.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — PASS: the cli, hooks and audit product suites (the new read and preflight-shape tests, the hook header bound) and the structure/plugin checks all green.
  - `(auto)` `node plugin/bin/esq expertise read esq:visual-craft 0 9` — exit 0, JSON with two sections, the second headed `The generic defaults`, and no `Where references come from` text.

## Risks
- Pre-mortem: the likeliest way this buys nothing is the build worker still reading whole modules — the session hook's line, an old habit of `cat`-ing `file` paths, or picking every section. Answered by removing `file` from the preflight entries (Task 1.2) and rewording the hook (Task 1.4); the post-release observation measures what actually loaded.
- Section choice can skip a rule a chosen section cross-references; id 0 is always read, and the revert rule above names this exact failure.
- Deferring `esq:visual-craft` can surface a generic look only at the walk, costing a rework edit there; the plan's design direction and `ui.md` still govern the build, and the rework shows in the measured eq/commit.
- `docs/ARCHITECTURE.md` describes the preflight's `expertise` field and `docs/SPEC.md` (build, "reads the expertise its files touch") stays true but less precise; both are projections their own commands refresh (`/esq:arch`, `/esq:spec`), never edited here. The removal probe's other hits (DECISIONS.md, past plans) are history, out of scope.
- `/esq:plan` and `/esq:review` still read matched modules whole; out of this unit, and the next lever if the measurement shows them heavy.

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-05

**Plan committed at:** 82ce63a

**Commits:** d7f6818, ca58374, 8b15428, a5c326c

**Verified:** a5c326c3450dc0b29c20b8169168514b591b065f
- `./scripts/audit.sh`
- `node plugin/bin/esq expertise read esq:visual-craft 0 9`

**What got built:** `esq expertise read <esq:name> [<id>…]` answers a module's chosen sections; build's preflight now carries only the branch verdict fields and a section outline per expertise module (no `file`, no unit inventories), build reads modules by section in the working-set turn, and `manual-verification.md` plus the `esq:visual-craft` sections load at the walk every UI phase runs; the session hook points at section reads.

**Verification:**
- (auto) ./scripts/audit.sh — exit 0, Clean — 7 checks (product): structure, package, no push, conformance, version, bounded runner, product suites (cli, hooks, audit) green; 30 s
- (auto) node plugin/bin/esq expertise read esq:visual-craft 0 9 — exit 0, 2 sections, the second headed `The generic defaults`, no `Where references come from` text
- Mutation check on the new read test: emitting every chosen section (no parent dedupe) reds 1 test; source restored, tree clean

**Decided for you:**
- architecture: section ids are `parseSections`' own numbering (`##` to `####`, as `esq projection read`), not `##`/`###` only — one numbering for both readers, and no shipped module has a `####` today — undo: filter `level > 3` out in `expertiseOutline` and `expertiseRead` in plugin/lib/expertise.mjs

**Surprises / decisions made during execution:** - The plan expected `parseSections` to make a module's `#` title a whole-file section; its heading pattern only matches `##`–`####`, so id 0 is already the preamble through the line before the first `##` and no special case was needed.
- `esq expertise read` refuses with exit 1 and a JSON `refuse` answer, as `esq projection read` does.
- The read tests use their own fixture directory (`tests/cli/fixtures/expertise-read/`) so the `--all` match fixture set stays unchanged.
- `tests/hooks/session-expertise.test.mjs` needed no edit: it already asserts the header against `HEADER_MAX`; the new header is 274 of 300 characters.

**Backlog candidates:** None.

**For Phase 2:** Last phase. B-206's disposition waits for the post-release observation on the next real-project build cycle (context at the build worker's first source read < 80k keeps it); `docs/ARCHITECTURE.md`'s preflight `expertise` description is stale until `/esq:arch` refreshes it.
