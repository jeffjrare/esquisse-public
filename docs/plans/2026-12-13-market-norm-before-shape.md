# A user-visible shape starts from how established products serve the same job

**Branch:** esq/market-norm-before-shape

**Origin:** main

**Reviewed at:** dc7dc77b00474b8dae82934eea450bb421319ece

## Context

A brief can fix what a person will see (a screen, a flow, a file they download) without ever checking how established products serve the same job. Today nothing makes esq look. Grill's *Look outside* covers engineering choices only (a dependency, a repeated pattern, a data or trust shape), and it is skipped "when the existing code already settles it". So today's code limits (an import that accepts one format, a fixed column set, a row cap) end up justifying a product shape, recorded as `inferred`. Ask-altitude says "UX" or "a screen adjustment" is never the user's, so a departure from what every reference product ships is decided silently. /esq:ui's *Current practice, checked* searched the chosen solution's mechanism rather than the user's job, and it read "no standard found" as a license. Review judges delivery against the brief, never against what a first-time user expects. A defect's remedy can grow into new screens, formats and motion, because no rule ties it to the size of the defect. When the user reacted with unease after landing, the session explained how the build matched its plan.

Observed failure pattern, generic: export → edit in a spreadsheet → re-import. The reference CRMs ship one export file, with a "view columns / all columns" choice and the record ID always included, and that same file re-imports. esq inferred two separate files from the import parser's limits, built and polished them across two plans and a corrective loop, then redid the work. The norm was the first search result.

SPEC § *Interrogation*, § *Adversarial review* and § *Le seuil d'une question* describe today's behaviour. This change extends them; `/esq:spec` refreshes them afterwards (user-triggered, not a prerequisite).

## Goal

A user who asks esq for anything they will see gets a shape that matches how established products serve that job, unless they chose otherwise. They are asked only when esq proposes to depart from that norm. A defect report gets the fix for the defect, not a redesign.

## Done looks like

- **Norm first.** A grill or ui brief for a user-visible change carries one `**Norm:**` line in `## Constraints & context`:
  - the user's job, in one sentence and in their terms;
  - one line per reference product (2–3 products): what it does, the URL, the date checked.
  - Searches are bounded (≤ 3, inside the command's announced bound) and phrased on the job, not on our solution.
- **Inherited, never re-searched.** /esq:plan, /esq:ui consuming a grill brief, and /esq:review reuse the `**Norm:**` line without searching again.
- **A null result is no license.** "Nothing found" names the queries tried. A shape esq then invents, if it adds a concept or step the user must learn, is put to the user like a departure.
- **Code is a cost, not a reason.** A shape justified only by "the code does X today" appears as a cost beside the norm-following shape, never as the reason. Grill's, ui's and plan's *Look outside* skip clause ("the code already settles it") says it never applies to what the user sees.
- **A departure is the user's.**
  - A user-visible departure from the norm is asked in the same question round as the other questions, with the norm, the departure and its cost to the user stated. The norm-following shape is recommended.
  - It is never recorded `inferred`, and it never holds other work: unanswered, it stays a proposal in the brief.
  - Following the norm is decided, never asked.
- **Build never departs.** A build hat call never departs from the brief's `**Norm:**`: where the plan leaves a shape open, the norm-following option is the call.
- **First-time read.**
  - /esq:review reads the delivered screen or output as someone who never saw the brief. A user-visible departure from `**Norm:**` that no user decision records is a 🔴. An `inferred`, delegated or *Decided for you* call never authorizes one.
  - /esq:ui's journey walk reports what a first-time person must learn or work around that the references do not ask of them.
- **Unease reopens the premise.** In /esq:review, /esq:build and /esq:land, a user's unease about what was built ("weird", "confusing") is answered first by re-asking the premise: the job, the norm, whether the shipped shape departs, and the norm-following shape when it does. The build's conformance to its plan is never the answer.
- **A defect's remedy is the size of the defect.** A brief or plan for a reported failure restores the expected result wherever the same failure reproduces, plus what that fix needs to keep working. Anything else (a new screen, flow, format or motion) is out of scope as a backlog candidate, which /esq:plan files as a row.
- `CLAUDE.md` principle 4 carries the rule in one sentence. The README rows and paragraphs for grill, ui, plan and review describe the new behaviour.
- **What completion proves:** the text and the consistency of its shared blocks. The model's behaviour under the new text is observed on the next real run (see Risks), not claimed at completion.
- No new audit check, no new stop, no new parsed format. `**Norm:**` is an ordinary bullet in an existing brief section.

## Approaches considered

1. **Skill prose at the decision points, one shared block for the producers (chosen).** Grill, ui and plan each carry an identical `<!-- shared:market-norm:start -->` block (job, bounded search, record once, null result, code-as-cost, departure-is-theirs, defect bound). The three commands that can fix a shape must change together, which is evidence (a) for a shared block. Review, ui's walk, build's hat calls and land's report each gain the one sentence their step needs. A second shared block, `shared:unease-reopens-premise`, covers review, build and land. User benefit: the norm is checked where the shape is decided, once, and it travels in the brief. Cost: ~10 short prose edits, about 1 KB added per producer skill load.
2. **A new research step or command ("/esq:norm") run before grill.** It is structurally different: a separate artifact and its own invocation. It loses because the user has to remember to run it (the one-entry-point preference), it duplicates grill's existing research slot, and it adds a stage to every visible change.

Counter-plan (Codex, blind) reached the same structure: the producers establish the record in the brief, the consumers inherit it, no new ledger or parser. Merged from it: ui's targeted keep-the-look exemption covers visual references only, never the norm; review's delegated / *Decided for you* language cannot authorize a departure. Rejected: five behaviour replay scenarios as validation (a general evaluation campaign; see Risks).

## Recommendation

Approach 1. The owning component is `plugin/skills/<name>/SKILL.md` (ARCHITECTURE § Components: skills own every judgment). No CLI, hook or parsed format changes. The boundary held is CLAUDE.md principle 5: no guard checks that these sentences are present. The only mechanical check is that each shared block is byte-identical across its carriers, verified in this plan and not added to the audit.

Text of the producer block. Wording may tighten in build; every rule stays:

```
<!-- shared:market-norm:start -->
**The norm before the shape.** When the work fixes something a person will see or handle — a screen, a flow, a file they download, a message they receive — new or changed, settle once how established products serve the same job before proposing a shape:

- **Name the job in one sentence**, in the user's terms and without our solution's name ("get my contacts into a spreadsheet, fix them, put them back", never "the re-import export").
- **Search the job, never our answer:** at most 3 searches, inside this command's announced bound, phrased on the job and the product category; read how 2–3 reference products serve it, their own docs first.
- **Record it once** as `**Norm:**` in the brief's `## Constraints & context` (planned without a brief: in the plan's `## Context`): the job, then one line per product — what it does, URL, date checked. A `**Norm:**` already in the brief or plan you consume is inherited and never searched again.
- **Nothing found is not a license.** The line names the queries tried and says the shape is ours; an invented shape that adds a concept or a step the user must learn is then put to them like a departure.
- **Today's code is a cost, never the reason.** A shape justified only by what the code does now (a format the parser accepts, a cap, a fixed column set) is written as a cost beside the norm-following shape, compared in the user's steps and the build it takes. The repository settles how to build; it never settles what the user sees.
- **Following the norm is decided; departing from it is theirs.** A user-visible departure (two files where the references ship one, an extra step, a familiar control renamed) is a missing product authority: ask it in the same round as any other question, the norm stated, the departure and its cost to the user beside it, the norm-following shape recommended unless the departure buys something the user named. Never record it `inferred`; unanswered — or raised where nobody can answer now — the norm-following shape is what proceeds, and the departure stays a proposal that holds no other work.
- **A defect's remedy is the size of the defect.** For a reported failure, scope restores the expected result wherever the same failure reproduces, plus what that fix needs to keep working; a new screen, flow, format or motion it does not need goes under `## Out of scope` as a backlog candidate, never in scope.
<!-- shared:market-norm:end -->
```

Text of the unease block:

```
<!-- shared:unease-reopens-premise:start -->
**Unease reopens the premise.** When the user reacts to what was built with unease rather than a named defect ("weird", "confusing", "why two?"), first re-ask the premise: the user's job in one sentence, how the `**Norm:**` references serve it (none recorded: at most 3 searches on the job), and whether the shipped shape departs from it. Say so plainly when it does and propose the norm-following shape. How the build matches its plan comes after, and never answers the unease.
<!-- shared:unease-reopens-premise:end -->
```

Decision recorded: `D-a-visible-shape-starts-from-the-norm` (Fondement: user, this conversation 2026-12-13).

## Phases

### Phase 1 — The producers check the norm before fixing a shape

- **Goal:** grill, ui and plan establish, record and respect the norm, and bound a defect's remedy.
- **Files touched:** `plugin/skills/grill/SKILL.md`, `plugin/skills/ui/SKILL.md`, `plugin/skills/plan/SKILL.md`
- **Tasks:**
  - Task 1.1: feat(grill): check how reference products serve the job before fixing a shape.
    - Insert the `market-norm` block before `### Whose question is it`.
    - Append to the ask-altitude *Look outside* skip clause: "— never for what the user sees: that is *The norm before the shape*".
    - In the brief template's `## Resolved decisions` guidance, say that a user-visible shape departing from `**Norm:**` is never `inferred`.
    - Add "at most 3 web searches per load-bearing decision" to the announce line's bound.
  - Task 1.2: feat(ui): search the user's job for the norm and keep it out of the keep-the-look exemption.
    - Insert the same block in Pass 3, before `### Territories, then references`. Its searches count inside the announced 8.
    - Amend *A targeted run*'s last bullet: "nothing is searched" covers visual references only; the norm still holds when the fix changes a shape.
    - Make the brief template's `**Current practice, checked:**` bullet sit beside a `**Norm:**` bullet.
    - Append the same skip-clause carve-out to ui's ask-altitude block.
    - In Pass 4 and *Then ask for the direction*: a delegated direction pick never authorizes a norm departure, and a direction that departs says so in the ask, the norm beside it.
    - In *A targeted run*: on a reported failure (a 🐛 row), the directions render the fix in the app's existing craft. A new signature or motion the fix does not need is a backlog candidate. A targeted run on a misreading, rather than a failure, keeps today's full craft.
    - After Pass 3 establishes or inherits `**Norm:**`, compare the Pass 2 walk's recorded steps against it. This is where Task 2.2's first-time read is judged, since the walk runs before the norm exists on a standalone run.
  - Task 1.3: feat(plan): inherit the norm, plan its shape first and bound a defect's remedy.
    - Insert the same block in `## Investigation`, after the feature/improvement paragraphs.
    - In the `## Approaches considered` template guidance, add: for a user-visible shape, the norm-following shape is the first candidate, and an approach departing from a recorded `**Norm:**` without a resolved user decision goes under *Resolve blocking decisions*.
    - Append the skip-clause carve-out to plan's ask-altitude block.
    - A brief's backlog candidates under `## Out of scope` are filed with `esq backlog add` in the plan's tail commit, unless an Open row already names them. Grill keeps writing only its brief.
    - In *Resolve blocking decisions*: when the departure question cannot be put (an unattended run, no question tool), the plan builds the norm-following shape and lists the departure under `## Open questions`. It never waits on it.
- **Verification:**
  - `(auto)` `for f in grill ui plan; do awk '/shared:market-norm:start/,/shared:market-norm:end/' plugin/skills/$f/SKILL.md | md5sum; done | sort -u | wc -l` — prints `1`: the three blocks are byte-identical
  - `(auto)` `grep -c 'shared:market-norm:start' plugin/skills/grill/SKILL.md plugin/skills/ui/SKILL.md plugin/skills/plan/SKILL.md` — each file counts `1`
  - `(auto)` `grep -n 'never for what the user sees' plugin/skills/grill/SKILL.md plugin/skills/ui/SKILL.md plugin/skills/plan/SKILL.md` — one hit per file, inside its ask-altitude block

### Phase 2 — The consumers read as a first-time user, and unease reopens the premise

- **Goal:** review, ui's walk, build and land judge the shipped shape against the norm. The rule reaches CLAUDE.md and the README.
- **Files touched:** `plugin/skills/review/SKILL.md`, `plugin/skills/ui/SKILL.md`, `plugin/skills/build/SKILL.md`, `plugin/skills/land/SKILL.md`, `CLAUDE.md`, `README.md`
- **Tasks:**
  - Task 2.1: feat(review): read the delivered shape as a first-time user against the norm.
    - Add a bullet to `## The review`, after the outcome bullets. Read the screen or output without the brief, and name what a person must learn, choose or work around that the `**Norm:**` references do not ask of them.
    - A departure a user decision records is answered. An unrecorded one is a 🔴 `Keep or align <shape>`, with `Why yours:` a product shape departing from the norm that nobody chose. An `inferred`, delegated or *Decided for you* call never authorizes one.
    - No `**Norm:**` on a user-visible change: one line saying the norm was not checked, and no search.
    - Insert the `unease-reopens-premise` block before `## Report`.
  - Task 2.2: feat(ui): report in the journey walk what a first-time person must learn that the references do not ask.
    - Add one bullet to `### Walk the journeys`. It records what a first-time person must learn, choose or work around, and that record is judged against `**Norm:**` after Pass 3 (Task 1.2).
  - Task 2.3: feat(build): never depart from the norm in a hat call, and reopen the premise on unease.
    - Add to `## A call made for a hat is recorded, never asked`: a hat call never departs from the brief's `**Norm:**`; where the plan leaves the shape open, the norm-following option is the call.
    - Insert the `unease-reopens-premise` block at the end of `## Append to execution log`'s report guidance.
  - Task 2.4: feat(land): answer unease about the landed feature by reopening its premise.
    - Insert the `unease-reopens-premise` block after the first sentence of `## Report and next action`.
  - Task 2.5: docs: carry the norm rule into CLAUDE.md principle 4 and the README rows.
    - Append to principle 4: "A user-visible shape starts from how established products serve the same job: today's code is a cost, never the reason, and a departure is the user's call." CLAUDE.md stays ≤ 81 lines.
    - Update the README rows for `/esq:grill`, `/esq:ui`, `/esq:plan` and `/esq:review`, and every paragraph describing what those commands do or ask.
- **Verification:**
  - `(auto)` `for f in review build land; do awk '/shared:unease-reopens-premise:start/,/shared:unease-reopens-premise:end/' plugin/skills/$f/SKILL.md | md5sum; done | sort -u | wc -l` — prints `1`: the three blocks are byte-identical and present (an absent block hashes the empty string, and three empty ones would also print 1, so the next step proves presence)
  - `(auto)` `grep -c 'shared:unease-reopens-premise:start' plugin/skills/review/SKILL.md plugin/skills/build/SKILL.md plugin/skills/land/SKILL.md` — each file counts `1`
  - `(auto)` `wc -l < CLAUDE.md` — at most 81
  - `(auto)` `./scripts/audit.sh` — PASS: skill frontmatter, README table exhaustiveness and the product node suites (the final phase's whole gate; this unit changes only skills and docs)

## Risks

- **Pre-mortem: the likeliest way this goes unused.** The model writes a `**Norm:**` line on its chosen solution ("preview of updates") instead of the job, and the rule turns into confirmation. The block's first two bullets answer this (job in the user's terms, query the job, never our answer), and review's first-time read is the second net. A prose rule's effect on model behaviour is **unproved at code completion**. The observation that settles it is the next real grill or ui run on a user-visible change: read its brief for a `**Norm:**` line phrased on the job, and check that no departure is recorded `inferred`. A replay campaign is deliberately not bought. Nothing about this observation holds landing.
- **Over-reach on trivial screens.** A label or spacing fix does not "fix a shape". The block's trigger is a shape someone sees or handles, new or changed, and a targeted keep-the-look ui fix that changes no shape pays nothing. Watch that the first runs do not search for button colours.
- **References disagree.** The `**Norm:**` line records the disagreement. With no common shape, the departure rule asks nothing, since no norm exists to depart from, and the shape is ours to justify in user terms.
- **Context cost.** About 1 KB per producer skill load, and 0.5 KB for the three unease carriers. This is accepted against the rework the rule prevents.

## Open questions

None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-13

**Plan committed at:** df67868

**Commits:** 7f0f92c, c9e4140, 14f9a77

**Verified:** 14f9a773692a0a673cb6725fc1741f3d40c59e69
- `for f in grill ui plan; do awk '/shared:market-norm:start/,/shared:market-norm:end/' plugin/skills/$f/SKILL.md | md5sum; done | sort -u | wc -l`
- `grep -c 'shared:market-norm:start' plugin/skills/grill/SKILL.md plugin/skills/ui/SKILL.md plugin/skills/plan/SKILL.md`
- `grep -n 'never for what the user sees' plugin/skills/grill/SKILL.md plugin/skills/ui/SKILL.md plugin/skills/plan/SKILL.md`

**What got built:** Grill, ui and plan each carry the byte-identical shared:market-norm block (job, bounded search on the job, Norm line recorded once, null result, code as a cost, departure is the user's, defect-sized remedy), the never-for-what-the-user-sees carve-out in their ask-altitude skip clause, and the command-specific hooks: grill's bound and never-inferred rule, ui's Norm brief bullet, walk-vs-norm judgement, keep-the-look carve-out, existing-craft fix for reported failures and departure-in-the-ask rule, plan's norm-first approach, unattended departure fallback and filing of a brief's out-of-scope candidates.

**Verification:**
- (auto) market-norm block md5 across grill/ui/plan — sort -u | wc -l prints 1
- (auto) grep -c shared:market-norm:start — 1 in each of the three files
- (auto) grep -n never for what the user sees — one hit per file (grill 107, ui 239, plan 152), each inside its ask-altitude block (95-108, 229-240, 143-153)
- (extra) scripts/check-structure.sh — exit 0 (references still resolve); the full ./scripts/audit.sh is Phase 2's final gate

**Surprises / decisions made during execution:** - The block was copied verbatim from the plan's Recommendation; no wording tightened.
- ui's targeted run now lists six exceptions (was five): the reported-failure craft bound is its own bullet.
- The ui and plan commit subjects follow the plan's task titles and exceed 72 characters.
- README rows for grill, ui and plan are not updated in these commits: the plan schedules them in Task 2.5, so the unit is not landable before Phase 2.

**Backlog candidates:** None.

**For Phase 2:** 1. The producer block lives in grill (before ### Whose question is it), ui (Pass 3, before ### Territories, then references) and plan (## Investigation, before Replacing a surface); the walk-vs-norm judgement Task 2.2 relies on is the paragraph right after ui's block.
2. Task 2.5 must also describe in README the grill bound change (at most 3 web searches per load-bearing decision) and plan filing a brief's out-of-scope candidates as rows.
3. The phrase never for what the user sees must stay out of the Phase 2 additions to these three files, or Phase 1's one-hit-per-file check stops holding.

### Phase 1 — reverified 2026-12-14

**Reverified by:** market-norm-before-shape-fixes item 3

**Verified:** 5657efc456a3908790258163c982e702b3569596
- `for f in grill ui plan; do awk '/shared:market-norm:start/,/shared:market-norm:end/' plugin/skills/$f/SKILL.md | md5sum; done | sort -u | wc -l`

### Phase 2 — completed 2026-12-13

**Plan committed at:** 98477da

**Commits:** cc012a9, 9c36c31, b357755, b6cf467, cc04379

**Verified:** cc04379b48a23c4570b19acfa44eaa5f97c678aa
- `for f in review build land; do awk '/shared:unease-reopens-premise:start/,/shared:unease-reopens-premise:end/' plugin/skills/$f/SKILL.md | md5sum; done | sort -u | wc -l`
- `grep -c 'shared:unease-reopens-premise:start' plugin/skills/review/SKILL.md plugin/skills/build/SKILL.md plugin/skills/land/SKILL.md`
- `wc -l < CLAUDE.md`
- `./scripts/audit.sh`

**What got built:** Review reads the delivered shape as a first-time user against the Norm (an unrecorded departure is a 🔴 Keep or align), ui's journey walk records what a first-timer must learn, build's hat calls never depart from the Norm, and review, build and land carry the byte-identical unease-reopens-premise block; CLAUDE.md principle 4 and the README rows and paragraphs for grill, plan, review and ui describe the rule.

**Verification:**
- (auto) unease-reopens-premise block md5 across review/build/land — sort -u | wc -l prints 1
- (auto) grep -c shared:unease-reopens-premise:start — 1 in each of review, build, land
- (auto) wc -l < CLAUDE.md — 80 (≤ 81)
- (auto) ./scripts/audit.sh — exit 0, Clean — 7 checks (product), 29 s
- (extra) Phase 1's market-norm md5 check still prints 1 and 'never for what the user sees' still counts 1 per producer file

**Surprises / decisions made during execution:** - The unease block was copied verbatim from the plan's Recommendation.
- In build, the unease block sits right after the reporting-and-stops load, the last paragraph of ## Append to execution log; the norm bullet closes ## A call made for a hat is recorded, never asked.
- The README also describes plan filing a brief's out-of-scope candidates as rows and grill's 3-search bound (Phase 1 hand-off), and documents the unease rule in the review paragraph for review, build and land together.
- Some commit subjects follow the plan's task titles and exceed 72 characters.

**Backlog candidates:** None.

**For Phase 3:** All phases complete. The unit is ready for /esq:review; the model's behaviour under the new text is observed on the next real grill or ui run (plan Risks), not claimed here.
