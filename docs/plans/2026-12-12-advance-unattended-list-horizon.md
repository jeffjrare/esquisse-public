# Advance runs unattended over a list of targets or the Now + Next horizon

**Branch:** esq/advance-unattended-list-horizon

**Origin:** main

**Reviewed at:** da2b1bb5c8853863b5039a7c6b261f1c4c3a5368

## Context
`/esq:advance` takes one target at most (a `Now` entry slug, or one `B-NNN`), hands back every plan already in flight, puts its question round *after* the walk, and stops at every autopilot or converge gate to ask in place. So the user cannot hand it "these 4-5 items" and walk away. A run can stop for hours on a question asked mid-walk, and a bare run never goes past `Now`. B-232 records the user's 2026-12-12 request: « que ce qui est au roadmap, now et next, puisse être traité par esq sans que je m'en occupe… ça se débloque tout seul, ça merge » + « passer en argument des noms de plan précis ou items de backlog, 4-5 à la fois — ce sera surtout ainsi que je l'utilise ». This plan changes behavior that SPEC § *Unattended roadmap walk — `/esq:advance`* documents (target selects within `Now`, questions after the walk, in-flight plans handed off, repair on land refusals only). The mandate authorizes it. SPEC is rewritten later by `/esq:spec`.

## Goal
The user types `/esq:advance B-211 B-213 my-plan B-205`, or `/esq:advance` alone. They answer every question in one sitting at the start, then leave. They come back to the units landed locally, each in the order given, and every parked unit is listed with the one command that resumes it.

## Done looks like
- `/esq:advance B-211 B-213 my-plan B-205` walks those four targets in that order, mixing backlog IDs and plan slugs. Several items of one roadmap entry share one plan. A `needs:` edge still holds: a target waiting on another target of the same run goes after it, and one waiting on something outside the run is reported, never forced.
- A plan the user names (or that covers a named item) is built, reviewed and landed like a plan the run wrote. The exception is a plan whose branch is checked out in another worktree: it is reported as held there and left alone.
- `/esq:advance` with no argument works `Now`, then `Next`, in file order. The roadmap is refreshed after every land, so a `needs:` edge freed by that land unblocks the next entry.
- Every question comes in one sitting at the start: grills to accept, rendered directions to pick, decisions the triage raised. After that the run asks nothing. A gate later in the run (an autopilot or converge 🔴, a `(manual)` pause, a plan that needed an answer) parks that unit, the run goes on with the others, and the final report lists the gate with the command that resumes it, usually `/esq:advance <plan-slug>`.
- An autopilot stop, a converge stop or a land refusal that needs no answer from the user gets one repair per plan before it reaches the user.
- The first lines state the bound before anything is spent: units, items to triage, and the clock time after which no new unit starts. Nothing is ever pushed.

## Approaches considered
- **Front stage, then a unit loop, in the advance skill, with one CLI fact added (chosen).** Triage every target with the existing `/esq:work` workers and render as today. Ask one question round. Then loop over units: plan, autopilot, converge, land, refresh. Autopilot and converge take a `park` keyword that sends a gate down their existing "question tool unavailable" path: print the block, then stop. `esq state`'s `inFlight` gains `heldBy`, read from git's worktree registry. Benefit: one command from a list, or the horizon, to local merges. Every lifecycle procedure keeps its single owner. Cost: one skill rewrite, two small keyword paragraphs and one CLI field. Limit: a plan's own blocking question still comes up mid-run (plans are written after the round), so it parks that unit.
- **A CLI-backed run record with session claims** (the counter-plan's structural choice). This persists resolved targets, dispositions, the repair allowance and an atomic branch claim per session. It loses because an advance run is one session, so its state lives in that session's context and nothing else reads it. Git already refuses to switch to a branch checked out in another worktree, which makes the worktree registry the one claim that matters. A claim store would be new machinery serving no second reader.
- **Write every plan in the front stage**, so a plan's questions also join the round. This loses because it holds the question round behind one plan subagent per unit (about 10 minutes each), which puts the user an hour or more from their first question on a 5-target run. A plan question is rare (`/esq:plan` decides within the mandate), and parking covers it.

## Recommendation
Take the first approach. The ownership boundary (ARCHITECTURE § skills/CLI) holds: the CLI owns the one structural fact (which worktree has a branch checked out), and the skill owns ordering, triage relay and parking. The specification, which build follows:

**Arguments.**
- Empty arguments mean a bare run.
- One `docs/<brief>.md` path outside `docs/plans/` adopts the project, as today, and then makes a bare run.
- Otherwise each whitespace-separated token resolves, in this order:
  1. `B-NNN` names that item alone (no longer its whole entry: naming the entry slug walks the entry). It inherits the `needs:` of the entry whose `covers:` lists it. When `inFlight[].planned` or a ` · Planned by <slug>` marker shows it planned, it names that plan.
  2. A `### <slug>` heading in `Now`, `Next` or `Later` names that roadmap entry.
  3. A plan slug or a `docs/plans/*.md` path names that plan. The slug is matched against the current tree's plans and `inFlight[].plans[].slug`, dated basename or bare slug.

  Any token that resolves to nothing stops the run before spending, naming each one. A failed lookup never widens into a bare run. Tokens that resolve to the same unit merge into one. Items of one covering entry form one unit, so they share one plan. A unit takes the position of its first token.

**Units and bound.**
- A unit is an entry, a one-item entry, or a plan.
- On a bare run the units are the `Now` entries, then the `Next` entries, snapshotted at preflight. The snapshot includes an entry that is **blocked by order** on another entry of the snapshot: it waits, and is reconsidered after each land. Entries already shipped, blocked on a `Needs-decision` item, or covering an epic are not units.
- An in-flight plan covering an item of a unit, or named by a `covers:` plan path, is carried through as one of that unit's plans. The unit's Open items that no plan covers still get **one new plan**, carried after the existing ones. An existing plan is never extended. An entry covering `epic:<slug>` stays a hand-off.
- A unit whose plan's `inFlight` unit has `heldBy` set is reported `held in <path>` and is skipped. Over a clean tree, a `git switch` to a unit's branch that git refuses for any reason (for example, a current-tree plan whose branch is checked out elsewhere, which `inFlight` does not list) parks that unit, quoting git's reason verbatim. It no longer halts the walk. Only a failed return to the starting branch still halts.
- The announce line states the bound: units, items to triage (= triage subagents), at most one plan, autopilot, converge and land per unit plus one repair, and a deadline 8 hours after start, printed as a clock time. After the deadline no new unit starts.
- Units not started are reported with `/esq:advance <their targets>` to resume. Units the refreshed roadmap promotes into `Next` mid-run are not taken: the bound was stated before spending.

**Front stage (the user may watch).**
1. Triage: the existing item loop, one `/esq:work` worker per Open, unplanned item, in unit order. Inline items close here, but only for units whose `needs:` are satisfied at preflight. A unit blocked by order is triaged with `/esq:work`'s `route` keyword, so nothing executes ahead of its prerequisite. When its turn comes in the unattended stage, each of its items that came back `inline` gets one `/esq:work` run, counted in the bound.
2. Renders: the existing step 4 rules, one per run.
3. Then one question round. Several `AskUserQuestion` calls go back to back, at most 4 questions each, with no work between them. One `PushNotification` comes first. The round asks:
   - grill now or later, per unit;
   - each render's pick;
   - each decision block a triage worker returned. These are no longer asked in place during triage; the apply-agent rules are unchanged.
4. Accepted grills run in this session. A held render follows its grill, with one follow-up pick (today's rule).
5. Then print one line: `Unattended from here — anything that needs you is parked to the final report.`

**Unattended stage, per unit in order, while the deadline holds.**
1. Re-check `needs:`:
   - an edge to a later unit of this run defers this unit until after that unit;
   - an edge to an entry still in a horizon and outside the run means blocked, reported;
   - a target that is shipped or absent behaves as today.
2. When the unit has items that came back to plan, or briefs the round settled, and no plan covers them, one `esq:plan` subagent writes a single plan for all of them. Today a unit could get one plan before the round and a second after it.
3. Switch to the plan's branch over a clean tree.
4. Read `esq branch check <plan>` once: `unit.incomplete` lists every plan on that branch still unfinished, oldest first. `/esq:autopilot <each> park` runs on them in that order, and then on the selected plan. Land requires every plan of the branch to be complete. Phases left → `/esq:autopilot <plan> park`. All phases complete with no `**Reviewed at:**` → `/esq:converge <plan> park`. Then `/esq:land <plan>`. A land refusal on review coverage runs converge once, then land; this is not counted as the repair.
5. A stop that is a user gate (decision block, `⏸`, a plan question) **parks** the unit. Record the block, return to the starting branch, take the next unit.
6. A stop that is a diagnosis needing no user authority (an autopilot failure, a converge failure, or today's two land refusals) gets **one repair per plan**, shared across the three stages. One `esq:work plan:<slug>` agent gets the stop's named action as its quoted task. Then resume from the stopped stage: autopilot → converge → land, or converge → land. A second stop parks the unit.
7. After a land, back on the starting branch, refresh the roadmap with today's three-way rule (`esq roadmap refresh`, write and commit, or one `esq:roadmap` agent on judgments). This now happens after every land, plus once at the end if triage changed a row and nothing landed.
8. The dirty-tree and return-branch halts are unchanged.

**Report.**
- Zone 2 gains parked units, ordered as today's rule 3. Each gate block is followed by `then /esq:advance <plan-slug>`.
- A held plan reads `held in <worktree path> — /esq:advance <slug> from there, or once it is free`.
- Units not started because the deadline passed list their resume command.
- Never push.

Supporting changes:
- **Autopilot and converge take `park`.** It is one paragraph outside the shared `decision-ask` block: with `park`, `AskUserQuestion` counts as unavailable, so a gate prints its block and the run stops. That path already exists. Their mandate lines are unchanged.
- **Land's mandate also covers every plan `/esq:advance` carried:** written by the run, resolved from the user's targets (including a plan covering a named item), or taken from its bare `Now`/`Next` horizon. Land itself never asks, so it needs no `park`.

**Decisions made here.**
- 8 hours: a night's run, which fits 4-6 typical units. It is a stated constant, not a configuration.
- `B-NNN` names the item alone: the user's list is the scope, and the entry slug stays available.
- A bare run also carries in-flight plans: the row's « ça se débloque tout seul, ça merge », with the worktree check keeping a concurrent session safe.

Recorded as `D-advance-walks-a-list-or-the-horizon-unattended`.

## Phases

### Phase 1 — A list of targets, carried to local merges, questions first
- **Goal:** `/esq:advance` accepts several mixed targets (items, entries, plans), asks every question in one round up front, then builds, reviews and lands each unit unattended, parking gates and repairing once per plan.
- **Files touched:** `plugin/lib/cli.mjs`, `tests/cli/autonomy.test.mjs`, `plugin/skills/autopilot/SKILL.md`, `plugin/skills/converge/SKILL.md`, `plugin/skills/land/SKILL.md`, `plugin/skills/advance/SKILL.md`, `scripts/check-plugin.sh` (the comment naming who invokes autopilot, converge and land), `README.md`, `docs/DECISIONS.md`
- **Tasks:**
  - Task 1.1: `feat(cli): esq state's inFlight names the worktree holding each unit's branch`. Add `heldBy`: the path of the registered worktree, other than this one, whose `branch` is the unit's branch (from `worktreeRecords`), or `null`. Prunable records don't count. The new test in `tests/cli/autonomy.test.mjs` runs `git worktree add` on `esq/topic` and expects `heldBy` to be that path. After the worktree directory is deleted (prunable), it expects `null`. After `git worktree remove` it expects `null`. The existing in-flight cases stay green.
  - Task 1.2: `feat(autopilot,converge,land): park keyword for advance's unattended stage`.
    - Autopilot and converge read a trailing `park` token: an `AskUserQuestion` gate takes the shared block's own "tool unavailable" path (print the option block and stop), and `→ Next` is computed as today. Autopilot's step 4 number cap still parses beside it.
    - Land's mandate sentence covers every plan advance carried (Recommendation, *Supporting changes*).
    - The README autopilot and converge rows show `[park]`, described as advance's mode.
    - The `check-plugin.sh` comment is updated.
    - Converge's `refuse` and unfinished-plan stops are unchanged.
  - Task 1.3: `feat(advance): several targets in one call, questions first, gates parked, one repair per plan`. Rewrite in `plugin/skills/advance/SKILL.md`, per the Recommendation's specification:
    - frontmatter `description` and `argument-hint: "[B-NNN | entry | plan …] | docs/<brief>.md"`;
    - the announce bound with units, triage count and deadline;
    - preflight resolution, units and dedupe;
    - triage holding decision blocks;
    - the round moved ahead of the unattended stage;
    - the unit loop with `park`, the shared repair allowance and refresh after each land;
    - the constraints and the report (zone 2 parked or held, not-started units, the hours line).

    Key the repair allowance and the parked state by plan slug, never by entry (L-89f02049e7: a marker read entry-wide silences later units). In `README.md`, update the advance row and every advance paragraph ("Run one command", the command reference bullet, `/esq:work`'s hand-off sentence if its wording narrows). In `docs/DECISIONS.md`, set the `Statut` and the index cell, by hand as precedent (03a1528):
    - `D-advance-target-selects-within-now` → `Superseded by [D-advance-walks-a-list-or-the-horizon-unattended]`;
    - amend these, each with one clause: `D-advance-builds-and-reviews-what-it-planned` (in-flight hand-off clause superseded), `D-advance-settles-with-the-user-after-the-walk` (the round now precedes the unattended work), `D-advance-lands-what-it-built` (the repair covers autopilot and converge stops), `D-advance-takes-any-backlog-item` (a slug resolves in any horizon or to a plan; `B-NNN` names the item alone), `D-orchestrated-skills-guard-in-body` (autopilot, converge and land also run on a plan named to advance).
- **Verification:**
  - `(auto)` `node --test --test-timeout=30000 tests/cli/autonomy.test.mjs` — passes, the new `heldBy` case included: path while the worktree exists, `null` after it is removed.
  - `(auto)` `grep -c "park" plugin/skills/autopilot/SKILL.md plugin/skills/converge/SKILL.md plugin/skills/advance/SKILL.md README.md` — every file counts at least 1: both delegated skills read the keyword, advance passes it, and the README names it.
  - `(auto)` `grep -c "heldBy" plugin/skills/advance/SKILL.md` — at least 1: advance reads the held fact from the CLI rather than probing worktrees itself.
  - `(auto)` `scripts/check-plugin.sh plugin` — exit 0: frontmatter contract intact, autopilot, converge, land and advance keep their invocation guards.

### Phase 2 — A bare run walks Now, then Next
- **Goal:** `/esq:advance` with no argument takes `Now`, then `Next`, refreshing the roadmap after each land, under the stated bound.
- **Files touched:** `plugin/skills/advance/SKILL.md`, `README.md`
- **Tasks:**
  - Task 2.1: `feat(advance): a bare run walks Now then Next while the bound lasts`.
    - Preflight takes the `Next` entries after `Now`, classified by the same rules, entries blocked by order included as waiting units. In-flight plans covering their items or named in `covers:` are carried; epics stay hand-offs.
    - The announce names `Now <n> + Next <m>`.
    - After each land the refreshed file is re-read for `needs:` and for the next unit not yet done. A `Next` entry the refresh shows shipped is skipped.
    - Zone 2 empty on a bare run → `/esq:roadmap` to see what moved up (today's `Now`-only sentence is generalized).
    - The README advance row and paragraphs say `Now` then `Next`.
- **Verification:**
  - `(auto)` `grep -c '## Next' plugin/skills/advance/SKILL.md` — at least 1: the bare walk's preflight names the `## Next` horizon it takes after `## Now`.
  - `(auto)` `./scripts/audit.sh` — PASS: structure (README coverage, references), plugin package and guards, no push, conformance, and the CLI, hooks and audit product suites, `autonomy.test.mjs` included.

## Risks
- **Pre-mortem: the user runs a 5-target list, and the first question comes 40+ minutes later, after triage and a render.** They walk away before the round, and the run waits on the round. Answer (Task 1.3): the round is preceded by a `PushNotification`, and the announce line says the questions come after triage. A user who stays away and answers nothing makes every grill and pick `Later`. Only `AskUserQuestion` blocks. If the harness keeps it open indefinitely, the run waits there, as today's round does. Unproved until a real run.
- **A plan's own question mid-run** parks its unit (plans are written after the round). Accepted, and reported in zone 2 with `/esq:advance <target>` to resume.
- **The `park` keyword is a skill-prose contract.** Autopilot or converge could still call `AskUserQuestion` from a sub-path not routed through the shared block (autopilot's `⏸` manual gate, converge's branch refusal). Both already stop without asking there. Build checks every `AskUserQuestion` mention in the two files against the `park` paragraph.
- **Context growth.** One session carries triage relays plus autopilot, converge and land bodies per unit. Over 6+ units it may compact. The 8-hour deadline caps it, and every step reads artifacts rather than carried prose. Watch it on the first long run.
- **Behavior is unproved by the audit.** The audit proves formats, the CLI fact and structure. That the walk orders, parks and repairs as written is observable only on a real run; the first one the user starts is that observation. No paid journey run is bought here.
- **Two sessions in the same worktree** are not detectable by `heldBy` (no second worktree). This is unchanged from today: advance already switches branches.
- SPEC § *Unattended roadmap walk* and ARCHITECTURE's advance lines go stale. `/esq:spec` and `/esq:arch` own them; `esq projection outline` reports the staleness.

## Open questions
None. The specification is the row's own five points, and the remaining calls (8-hour deadline, item-alone `B-NNN`, in-flight plans carried on a bare run) are recorded in `D-advance-walks-a-list-or-the-horizon-unattended`.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-12

**Plan committed at:** eabd8f7

**Commits:** 8eeadd3, 73ea30f, ddd9329

**Verified:** ddd93297160605d5b88e303efc249ed9119343b8
- `node --test --test-timeout=30000 tests/cli/autonomy.test.mjs`
- `grep -c "park" plugin/skills/autopilot/SKILL.md plugin/skills/converge/SKILL.md plugin/skills/advance/SKILL.md README.md`
- `grep -c "heldBy" plugin/skills/advance/SKILL.md`
- `scripts/check-plugin.sh plugin`

**What got built:** `esq state`'s `inFlight[]` now names the other worktree holding each unit's branch (`heldBy`, prunable records ignored). Autopilot and converge take a trailing `park` keyword that turns every gate into a printed block and a stop. Land's mandate covers every plan advance carries. `/esq:advance` is rewritten to take several mixed targets in order, ask every question in one front round, then plan, build, review and land each unit unattended, parking gates and repairing once per plan, with the roadmap refreshed after each land under an 8-hour deadline.

**Verification:**
- (auto) node --test --test-timeout=30000 tests/cli/autonomy.test.mjs — 14 pass, the new heldBy case included (path while the worktree exists, null once prunable, null after git worktree remove); each new assertion was made red once by breaking the code (prunable filter dropped, heldBy nulled), then restored
- (auto) grep -c park — autopilot 2, converge 1, advance 25, README 6: each at least 1
- (auto) grep -c heldBy plugin/skills/advance/SKILL.md — 3
- (auto) scripts/check-plugin.sh plugin — exit 0
- (auto, blast radius) node --test --test-timeout=30000 tests/cli/*.test.mjs — 533 pass in 16 s: cli.mjs is the shared CLI module, so every CLI suite ran against the new inFlight field
- (auto, extra) scripts/check-structure.sh — clean; esq validate — valid, findings identical to before the phase

**Decided for you:**
- product: a unit waiting on a later unit of the run is deferred past it once; still unmet then, it is reported blocked rather than retried again — bounds the reorder — undo: plugin/skills/advance/SKILL.md, The unattended stage step 1
- product: a unit any of whose carried plans is held in another worktree is skipped whole, not only that plan — land needs every plan of the branch — undo: plugin/skills/advance/SKILL.md, Preflight step 3 Carried plans
- product: decision blocks triage raises now join the up-front question round as a third question kind (To decide), and a plan subagent's question parks its unit — undo: plugin/skills/advance/SKILL.md, The question round and unattended step 2
- design: the README advance row escapes its argument pipes (\|) so the table keeps three columns — undo: README.md command table, advance row

**Surprises / decisions made during execution:** - `esq merge refresh` merged main into the branch before the phase (dd0575a, 1 commit behind).
- Plan-question parking, the time-sorted roadmap refresh and the bare run taking only `Now` stay as written for Phase 2, which adds `Next`: the Phase 1 skill never names the `## Next` horizon in its bare walk, only in target resolution (`### <slug>` in Now, Next or Later).
- Every `AskUserQuestion` mention in autopilot and converge was checked against the `park` paragraph (Risks): each runs through the shared decision-ask block or names a report state, so `park` covers them all; their `⏸` manual gate and converge's branch refusal already stop without asking.
- `D-advance-walks-a-list-or-the-horizon-unattended` was already in the registry from planning, so only the six older entries were superseded or amended by hand.

**Backlog candidates:** None.

**For Phase 2:** 1. The bare run lives in advance's Preflight steps 1b-3 (`Bare run:` bullet takes `## Now` only) and the announce's `in Now` clause; the zone-2-empty line in The report still says `Now`. Phase 2 extends those to `Now` then `Next`.
2. Refresh after each land is already wired (The unattended stage step 7, Refresh the roadmap), so Phase 2 only adds the re-read for the next unit and the shipped-skip of a `Next` entry.
3. The README advance row and the command-reference bullet say `the roadmap's Now items`; Phase 2 says `Now` then `Next` in both, plus the `Run one command` section.

### Phase 2 — completed 2026-12-12

**Plan committed at:** 133e617

**Commits:** db61f34

**Verified:** db61f3454be0f2ff66d5503797d2f983e7fab32f
- `grep -c '## Next' plugin/skills/advance/SKILL.md`
- `./scripts/audit.sh`

**What got built:** A bare `/esq:advance` now snapshots the `## Now` entries, then the `## Next` entries, classified by the same rules (in-flight plans carried, epics handed off, order-blocked entries waiting), announces `in Now <n> + Next <m>`, and after each land re-reads the refreshed roadmap to free waiting units and skip a snapshot entry the refresh shows shipped. The README row, the Run one command section, Starting a new project and the command-reference bullet say Now then Next.

**Verification:**
- (auto) grep -c '## Next' plugin/skills/advance/SKILL.md — 1
- (auto) ./scripts/audit.sh — exit 0, Clean — 7 checks (product), product suites included, 28 s

**Surprises / decisions made during execution:** - The README's Run one command section had no bare-run bullet; one was added (`The roadmap, hands off`) rather than rewording the batch bullet.
- The shipped-skip reads a snapshot entry as shipped when the refresh evicted it to `## Shipped` or closed every covered item, matching preflight's already-shipped rule.

**Backlog candidates:** None.

**For Phase 3:** Last phase: the plan is complete; review with /esq:review or /esq:converge.
