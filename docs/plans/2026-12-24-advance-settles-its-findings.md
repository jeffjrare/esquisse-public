# /esq:advance settles the findings its own run filed

**Branch:** esq/advance-settles-its-findings

**Origin:** main

**Reviewed at:** 2588b0eddde0b552122e8834162933234a721012

## Context

Build, review, check and fix file out-of-scope defects with `esq backlog add`. `/esq:advance` walks roadmap entries and named targets only, so rows filed during its run are never picked up: on 2026-12-24 one run filed 7 small bugs, fixed none and placed none. The user asked for a findings pass, one per run, between the last unit and the closing round.

This changes documented behavior in SPEC § *Unattended roadmap walk* (the walk ends on a list of new rows) and adds one instruction to § *Roadmap*; `/esq:spec` refreshes both later. It keeps § *Backlog*'s and ARCHITECTURE § Rules' meaning of out-of-scope: a defect in the unit's own code still blocks that unit. Owning components: `plugin/lib/cli.mjs` for the fact (which rows are new, what already covers them), `plugin/skills/advance` for the pass, `plugin/skills/roadmap` for placement, as the one writer of `docs/ROADMAP.md`'s durable part.

## Goal

After an `/esq:advance` run, the user finds the small bugs it uncovered already fixed and closed, and every other one asked about or sitting in the roadmap's `Next` with a reason, so the next bare `/esq:advance` takes it.

## Done looks like

- A run that files 7 small bugs ends with those bugs fixed, each in its own commit with its test, and its row closed naming that commit.
- A finding that needs a plan is an entry in `## Next` with a why-now saying what breaks and for whom. A finding that needs the user's choice was asked in the closing round.
- The report says what was fixed and what was placed; it never ends on rows that were only filed.
- The run announces the extra cost before spending it: one findings worker, and at most two placement runs.
- Past the deadline nothing is fixed, and everything is still placed.
- Nothing is pushed, and a fix whose checks fail leaves no commit in effect and a clean tree.

## Approaches considered

- **A pass inside advance, one worker over all rows, the CLI naming the rows (chosen).** The findings are settled in the run that made them. Cost: one worker context, plus one or two roadmap runs. Limit: rows on a parked unit's branch are not visible until that unit lands.
- **Feed the new rows back in as units of the walk.** Reuses triage, plan, build, review and land unchanged, but buys one triage worker per row and is recursive by construction: each unit files more rows. It breaks the bound stated before spending.
- **Let build and review fix out-of-scope defects as they meet them.** No pass at all, but it widens every unit's diff, muddies its review and changes what "out of scope" means, which the user excluded.

For the fact itself, `plugin-runtime` prefers extending a read-only verb over adding a sibling. `esq state` answers "what stands now" and is read at every preflight; "what appeared since a commit" is a different question with a required argument, and the user asked for a verb. `esq backlog added` reuses `state()` for coverage rather than recomputing it.

## Recommendation

Add `esq backlog added --since <commit>`, a `place` instruction to `/esq:roadmap`, and the pass to `/esq:advance`.

**The order inside a run**

1. Last unit taken, or deadline passed; advance is on the starting branch with a clean tree.
2. `esq backlog added --since <starting HEAD>` gives the rows. The pass keeps those `Open` or `Needs-decision` with no `entry` and no `carriedBy`. It leaves out `💡 idea` rows, and rows sourced `manual` or `work`, which the user filed and the run did not.
3. Before the deadline: **one** worker takes every kept row in turn, sizes it, and fixes it when small.
4. One `/esq:roadmap place …` run places what is left, except the rows with a decision to ask.
5. The closing round asks the findings' decisions beside the parked units' ones, and resumes units as today.
6. After the closing round the verb is read once more. Any kept row still uncovered (filed by the pass, by a resumed unit, or left by an unanswered decision) is placed by a second `place` run. It is never worked: this is what keeps the pass single and non-recursive.

**Choices made here**

- **Placed in `## Next`, never `Now` or `Later`.** Bare advance walks `Now` then `Next`, so `Later` would lose the row again, and `Now` is the user's own commitment. The position inside `Next` follows the lens; existing entries keep their relative order.
- **`/esq:roadmap` writes the why-now**, from the row, its detail and the worker's finding. Advance never authors one, and past the deadline there is no worker to supply it.
- **Row fixed, then checks once, then rows closed.** Each fix is committed only after its own test passes. The project's checks run once over all the fixes, and only then are the surviving rows closed, in one bookkeeping commit. A fix the final run turns red is reverted with `git revert`, never a reset, and its row is placed.
- **Polish is what `/esq:fix` already calls it:** a row that names no failure for anyone. The worker recognizes it; it is neither worked nor placed, and the report counts it with the ideas on one `○` line, so it does not read as an unsettled finding.
- **No `docs/ROADMAP.md`:** `esq backlog add` already ranks each row, and in such a project the backlog is the queue. The pass creates no roadmap; the report says the rows are ranked in the backlog and names `/esq:roadmap plan`.

Expertise: none of the modules bears on this change.

## Phases

One phase: the verb and the `place` instruction have no user-visible use without the pass.

### Phase 1 — The findings pass

- **Goal:** `/esq:advance` fixes, asks or places every finding its run filed, and says so.
- **Files touched:** `plugin/lib/cli.mjs`, `tests/cli/backlog-added.test.mjs` (new), `plugin/skills/roadmap/SKILL.md`, `plugin/skills/advance/SKILL.md`, `README.md`, `docs/guide/commands.md`, `docs/guide/backlog-roadmap-epics.md`
- **Tasks:**
  - Task 1.1: `feat(cli): esq backlog added --since names the rows filed since a commit and what covers them`
    - Read-only. Answers `{since: <full hash>, rows: [{id, type, concern, summary, source, status, entry, carriedBy}]}` for each row the ledger holds now whose ID is absent from `docs/BACKLOG.md` at `<commit>`, restricted to `ROW_STATUSES` (closed rows are settled).
    - `entry` is the slug of the `Now`/`Next`/`Later` entry covering the row, through `covers:` or its epic (`live` and `epicItems` of `state()`), else `null`. `carriedBy` is the slug of the in-flight plan holding it (`inFlight[].planned`), or the slug of its own ` · Planned by <slug>` marker, else `null`. Reuse `state(root, { rows: true })`; write no second reading of coverage.
    - Refuse with exit 2: a missing `--since`, an extra argument, a value that does not resolve to a commit, a commit that is not an ancestor of `HEAD`, a ledger that will not parse on either side. A value starting with `-` never reaches git as a flag. No ledger at `<commit>` → every current row is new; no ledger now → `rows: []`.
    - Read the old ledger with an explicit large `maxBuffer` (L-57e1e22f77). The usage string at the end of the file is one single-quoted literal, so the new help carries no apostrophe (L-894e938fce).
    - Tests, in a throwaway repository as `backlog-distribution.test.mjs` builds one: a row added in a later commit and one added but uncommitted are both returned; a row that existed at the commit and only changed status or summary is not; a row covered by `covers:`, one covered through an epic, and one `Planned` on an unmerged plan branch carry their slug; a `Done` new row is absent; the no-ledger cases; each refusal; the ledger is byte-identical afterwards.
  - Task 1.2: `feat(roadmap): place puts a run's findings in Next with a why-now it writes`
    - One Mode C row: `place B-a, B-b, …`, each optionally followed by what a worker found. Unlike `add`, the why-now is this run's to write, from the row, its detail section and that finding: what fails, for whom, what waiting costs. Rows that change the same files, or share one cause, become one entry.
    - Position in `## Next` by the lens among the entries there, never in `Now` or `Later`, and moving no existing entry relative to another. It names a position, so Mode C's existing rank, refresh and single-commit order applies unchanged. A row an entry already covers is reported and skipped.
    - State it in the same commit in `docs/guide/backlog-roadmap-epics.md` (the edits paragraph) and in the `/esq:roadmap` row of `docs/guide/commands.md`.
  - Task 1.3: `feat(advance): a findings pass fixes, asks or places what the run filed`
    - **New section between unattended step 8 and `### The closing round`**, holding the order above. `Same deadline`: read the clock once before spawning; past it, no worker, straight to `place`.
    - **The worker:** one `general-purpose` agent, `model: opus`, described `esq:work`, with the shared spawn and unattended text. It invokes `/esq:work` once, on the first row, and follows that loaded procedure for each next row in turn rather than invoking it again. The prompt states only the differences the pass makes:
      - a row it would call inline is fixed with a test that fails without the fix, that test is run, and the code is committed alone naming the row; the row is not closed yet;
      - a fix whose test fails, or that grows past inline, has only its own edits undone: no commit, clean tree, next row;
      - any other verdict (plan, grill, ui, epic) executes nothing and comes back as one line saying what the row needs and why;
      - only a missing user authority comes back as an option set, in triage step 1's shape, each `do:` also saying how it leaves the row (`esq backlog set-status …` for a drop or an accepted state);
      - a row naming no failure comes back as `polish`, untouched;
      - a new defect it meets is filed with `esq backlog add`, committed, and not worked;
      - after the last row, the project's own checks run once. On a red, the failing files alone are run again; for each still red that a fix can cause, that fix is reverted with `git revert` and those files re-run once; still red, every remaining fix of the pass is reverted. A failure no fix can cause is reported with its mechanism and reverts nothing;
      - the surviving rows are then closed with `esq backlog set-status <id> Done --resolution "<hash> — <what changed>"`, chained, in one `backlog:` commit.
    - **Read the artifacts, not the narration:** fixed = the row is `Done` and an unreverted commit names it. A commit without a closed row (a worker that died before its checks) is placed with `fix <hash> committed, project checks not proven`. A dirty tree after the worker is the existing first halt.
    - **Placement:** a synchronous `esq:roadmap` agent invoking `/esq:roadmap place …` with each row and the worker's line. Reword § Refresh the roadmap's "Never reorder, promote or re-derive the queue yourself" so it still holds beside this delegated placement.
    - **Closing round:** it also opens when only a finding needs a choice, and its notification counts those. After it, the second reading and its place-only run. Without `AskUserQuestion`, the decision block keeps its zone-2 line and the row is placed.
    - **A halted walk runs no pass** (dirty tree, or no safe return to the starting branch): zone 2's halt entry then names the unsettled rows with `/esq:advance <those IDs>`, since a later run's starting HEAD would no longer show them.
    - **Announce lines:** the bound gains `then one findings pass: one worker over every small finding the run filed, the project's checks once, and at most two /esq:roadmap placements`; the resolved-target line says the same in a few words.
    - **Constraints:** "Orchestrate only" names the findings worker and the `place` run among the mutations it delegates; "One triage subagent per item" names the one worker over several rows as its exception, and that the pass never recurses; "Never retry" is unchanged.
    - **Report:** `✔ findings  <n> fixed (B-a <hash>, …) · <n> placed in Next (<slug>, …) · <n> asked`, then `○ left` for ideas and polish. The final notification counts the fixed and the placed. No line lists a finding as merely filed.
    - In the same commit: README's `/esq:advance` table row and its *A batch to hand off* bullet, `docs/guide/commands.md`'s `/esq:advance` row, and the `/esq:advance` paragraph of `docs/guide/backlog-roadmap-epics.md`.
    - Read the result against these cases: 7 small bugs; none filed (no agent spawned, no line but `○ findings none filed`); a row covered by an entry; one fix red on its own test; two fixes green alone and red together; deadline passed; a decision nobody answers; a resumed unit filing a new row; a project with no roadmap; a run over named targets.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — exits 0: the product suites, the new verb's tests among them, and the plugin, structure, conformance and no-push checks all pass

## Risks

- **Likeliest reason it disappoints:** the worker calls most rows "needs a plan", and the user gets seven roadmap entries instead of seven fixes. `/esq:work` leans to a plan when torn, and that stays. Task 1.3 passes back what each row needs, so the report shows why a row was not fixed.
- **Fixes on the starting branch get no `/esq:review`**, like every inline fix `/esq:work` makes today. The test per fix and the one full check run are the net.
- **One worker carries every row in one context.** A run that files dozens may exhaust it; rows it did not reach are still Open, so the second reading places them.
- **A session killed mid-run loses the starting HEAD**, and a parked unit landed later by a direct `/esq:land` brings its rows outside any pass. Both leave rows ranked in the backlog but unplaced, as today; the next derive lists them.
- **Skill behavior is not proven by the audit.** The outcome stays unproved until a real `/esq:advance` run files findings; that run's report is the observation.

## Open questions

None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-24

**Plan committed at:** ba2fa4d

**Commits:** 042f034, dabfbd4, 0651298

**Verified:** 0651298750130063b020936a97a53b57a6139455
- `./scripts/audit.sh`

**What got built:** /esq:advance ends on one findings pass: a single worker fixes the small defects the run filed, one /esq:roadmap place run enters the rest in Next with a reason, and the closing round asks the choices. esq backlog added --since names the new rows and what already covers each.

**Verification:**
- (auto) ./scripts/audit.sh — exit 0 in 28s, 7 checks clean, the product suites with the 5 new backlog-added tests among them
- Each new test was seen red under a mutation of what it guards (buffer, new-row filter, plan slug, epic coverage, ancestry); the --end-of-options mutation stayed green, since a value suffixed ^{commit} is no git flag either way
- Skill text read against the ten cases Task 1.3 lists; its behavior in a real run is not proven by the audit

**Surprises / decisions made during execution:** - inFlight[].planned rows gained an additive plan slug: a branch can carry several plans, and the row on the starting branch has no marker to say which one promised it
- The verb is read again right after the worker, so rows the pass itself filed go into the first placement instead of buying a second run; the bound of two placements is unchanged
- Added beyond the task text: a row still without an entry after the last placement is reported as not placed with its command, a fix that fails its own test has its own report form, and a bare run that placed an entry ends on /esq:advance
- Reading the skill against the cases found two gaps (no report form for a fix failing its own test, and undoing it did not cover added files), both corrected in Task 1.3's commit

**Backlog candidates:** None.

**For Phase 2:** Last phase. The first real /esq:advance run that files findings is the observation of the outcome; /esq:spec still owes the refresh of its Unattended roadmap walk and Roadmap sections.

### Phase 1 — reverified 2026-12-25

**Reverified by:** advance-settles-its-findings-fixes item 1

**Verified:** 1cf980351425f0e27d28cb8ece78e686e0420ac6
- `./scripts/audit.sh`

### Phase 1 — reverified 2026-12-25

**Reverified by:** advance-settles-its-findings-fixes item 2

**Verified:** 4d28f1341189de7742ed40427386cbbe3baa0d35
- `./scripts/audit.sh`

### Phase 1 — reverified 2026-12-25

**Reverified by:** advance-settles-its-findings-fixes item 3

**Verified:** e8791397e5731601e12bdf5f1f48233b79a17072
- `./scripts/audit.sh`

### Phase 1 — reverified 2026-12-25

**Reverified by:** advance-settles-its-findings-fixes item 4

**Verified:** ab633f45868b2ce26d29ae31dd135fab59a32bc8
- `./scripts/audit.sh`
