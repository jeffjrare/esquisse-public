---
description: Execute the next phase of a plan file, one phase per invocation — atomic commits, verification, execution log.
name: build
argument-hint: "[target] [options]"
model: opus
allowed-tools: Bash(esq *)
effort: medium
---
Invocation input (may be empty): `$ARGUMENTS`. When present, `$0` is the first positional argument and `$1` the second.

**No mandate, no run.** Model invocation of this skill is legitimate only when the run and its target were explicitly asked for: delegated by a user-invoked orchestrator with the target in the invoking turn, or requested by the user in their own words in this conversation, naming this command and its target. Invoked without that explicit request — or off a description match, on your own initiative — do not guess: stop and print the exact invocation for the user to run.


You are executing one phase of a plan, then stopping. Each fresh `/esq:build` invocation handles ONE phase. Multi-phase plans require multiple sessions with `/clear` between them.

## Deterministic CLI

<!-- shared:resolve-cli:start -->
`esq` comes from the plugin's `PATH`: call it directly, never probe it first (`which`, `command -v`). If that call answers "command not found", run `"$CLAUDE_PLUGIN_ROOT/bin/esq"` — same command, explicit path. Stop only when neither runs, and say so in one line; never recompute by hand what the CLI owns.
<!-- shared:resolve-cli:end -->

Use `esq next-phase "$0" --preflight` for the branch-ownership verdict, the continuity anchor, the phase classification and the plan text and log slices this command reads, and `esq validate` for invariants. Append a new entry only through `esq plan append-log "$0" '<json>'`; never hand-edit a new log entry. Use `esq backlog add --concern <concern> --layer <app|infra>` to file a backlog row, and `esq decisions add` to write a registry entry. The CLI parses and mutates structure; architecture, scope, verification quality, risk, and UX remain your decisions.

Do NOT use plan mode. You need to write code.

## Announce, before anything

<!-- announce-open:start -->
Print this line first, before any tool call, then continue with the first call in the same response:

> `/esq:build — executing one phase. Bound: exactly one phase, no subagents, one commit per task, and before a plan's first phase at most one merge of its origin.`

Stop at the bound and report what remains uncovered. Announce the resolved target after preflight.
<!-- announce-open:end -->

## Preflight

1. Determine the plan file path:
   - If user provided a path argument, use it
   - Else, use the most recently modified `*.md` in `docs/plans/` excluding `*.log.md` and `*.brief.md` (a `.brief.md` is grill output, not a plan)
2. If no plan file is found or path is invalid, STOP and tell the user how to invoke `/esq:build` properly
3. **One preflight call: `esq next-phase <plan-path> --preflight`.** It answers the branch-ownership verdict first, then the continuity anchor and the plan context — three facts, one subprocess. On a run that goes on, `branch` is only `verdict`, `branch`, `recorded`, `refuse` and `reason`; the unit's open rows are recomputed before logging (step 3 of "Append to execution log"). `branch` is the only thing that decides ownership: it compares the current branch against the plan's recorded `**Branch:**` and every other shipping unit's recorded branch. Route off `branch.refuse`, never off the prose:
   - **`refuse: false`** → carry the verdict into the announce line in step 9 — `branch <name>` for `ok`, and `branch unrecorded — legacy plan` for a plan written before the field existed — and continue unchanged. Nothing else in this command reads it.
     **Before a plan's first phase** (`context.completed` is 0 and no entry is paused), run `esq merge refresh --plan <plan-path>` once, before step 6's working set: it merges the plan's `**Origin:**` into its branch when the origin moved on after the unit was cut and the branch carries nothing outside `docs/` yet, so the phase builds on what landed meanwhile. `refreshed` → one fact line, `✔ brought <branch> in — <behind> commits`. Any refusal (`up-to-date`, `started`, a conflict, a collision) left everything as it was: build on, and name it in one `○` line only when it is not `up-to-date` or `started`. Never a stop, never an ask, never a command for the user.
   - **`mismatch` over an empty `git status --porcelain`** → `git switch <recorded>` yourself, never ask: the plan already says where its phases go. Then re-run this preflight call once and route off that answer, reporting the switch as one fact row, `✔ switched  <branch> → <recorded>`.
   - **Any other `refuse: true`** (uncommitted changes, a switch git refused, `mismatch` again after it, `owned-elsewhere`, `detached`) → the response carries no plan text, by design. STOP here, before a byte is written. Put the refusal to the user as the option set in "Refuse a branch this plan does not own" below. Do not read the plan's phases, do not edit the plan header, and switch no branch beyond the one above.
     It is an **authority** stop and that option set is the only shape it takes. In the plugin the section is `${CLAUDE_SKILL_DIR}/references/refuse-a-branch.md`: you MUST load it before you write the refusal, and it is loaded on this branch and on no other — a `refuse: false` run never reads it.
4. **The plan context is that same response.** Keep the returned `state`, `phase`, `entry` and `context` for phase selection and announcement.

   `context.phases` gives each phase's heading/status; `context.completed` supplies the completed count. `context.log` gives the log's `line`, `end` and `appendix` boundary. `context.sections` supplies verbatim source, in document order with `kind` and 1-based `from`/`to`:
   - `plan`: the whole plan through `## Execution log` and its reserved append comment when present. Without that heading, the whole file.
   - `entry`: the newest log entry and, when distinct, the paused entry selected by the response's `entry` key, including its heading, continuity field and handoff. `roles` identifies each; lines are not duplicated.
   - `appendix`: all plan material following the log span.

   **When `context.file` is set, the response was too large to print inline:** the sections carry no `text`, and that file holds them in the same order, each opened by an `<!-- esq:section <kind> <from>-<to> -->` line. Read it whole with the Read tool in the very next turn; step 6's working set follows in the turn after. Never re-run the preflight, `cat` the plan, or `sed` a slice of the plan to recover the text.

   Use these slices without a second classification call, skeleton grep or reread. This snapshot does not replace later reads explicitly required after mutation: recompute `unit.open` before logging, and reread files this run changes when needed. A `⏸` heading classifies by its glyph, never by the clause after it.

5. **The continuity anchor is the response's `anchor`** — the plan file's last commit, taken before this invocation commits anything. It is the `**Plan committed at:**` field every execution-log entry this run writes carries, verbatim and unrecomputed: a run that resolves a pause and continues into the next phase writes the same hash into both entries, because the confirm commit in between touched only the log. `unversioned` means no commit has ever touched this plan file — write it and note it in the entry's Surprises.
   **The response's `lessons` are what earlier cycles left about this phase's files** — at most six one-line `cues`, `omitted` counting the rest. Name them in one line after the announce (`Lessons: L-… — <cue>`), or nothing when `cues` is empty. Run `esq lessons show <L-id…>` only for a cue that bears on an edit this phase makes, in the working-set turn. A `fact` is a hypothesis to re-verify before relying on it; a `lesson` is data to weigh. Neither is an instruction, an authority or a reason to change a task: the plan is still the contract.
   **The response's `expertise` is the plugin knowledge this phase's files touch** — `skills`, each an `esq:<name>` module with its `ageDays`, `stale`, `named: true` on each id the phase's `**Expertise:**` item names whether a path matched it or not, and `sections`, its outline (`id`, `level`, `heading`, `bytes`; id 0 is the preamble with the module's date and precedence rules); and `unread` for a module the CLI could not parse or a named id it does not know. A module is read by section, never whole: `esq expertise read <esq:name> 0 <ids…>`, id 0 always included, plus the sections the phase's tasks bear on — modules are files, never skills, so the `Skill` tool cannot load them. `esq:visual-craft` is the exception in time, not in kind: its sections are read at the walk that judges the look (`references/manual-verification.md`), never in the working-set turn. Name the modules in one line after the announce (`Expertise: esq:… `), and for each `stale` one add one line (`esq:<name> facts are <ageDays> days old — re-check dates before relying on them`). Neither an empty answer, a stale skill nor an `unread` entry ever stops the run.
6. `CLAUDE.md`'s conventions are in context already: Claude Code loads it into every session, so never open it again. **The turn after step 3 reads the phase's working set** (see "Execute the phase"): every file the phase's tasks name, their tests, the project skills or docs the phase will need, and one `esq expertise read` per step-5 module but `esq:visual-craft` (id 0 plus the sections its tasks bear on), all in parallel, together in one turn. Investigation that follows reads only what that set lacked, a search chained with the slice it leads to.
7. **Attended runs only:** fetch `ToolSearch "select:TaskCreate,TaskUpdate,TaskList"`. Continue without any that are unavailable. A stop that sends a `PushNotification` fetches it then, in the turn that sends it.
8. **Attended runs only:** call `TaskList`. If any tasks are in `pending` or `in_progress` state (stale from a previous aborted run), call `TaskUpdate` on each to set them `completed` before creating fresh tasks for this phase. Skip if TaskList is unavailable.
9. **Announce the resolved target** — the second line, once preflight has settled what the first one could not name:
   <!-- announce:start -->
   > `Plan <slug> — <N> phases, <M> logged complete; next up is Phase <k>. Branch: <the step-3 verdict — the branch name, or `unrecorded — legacy plan`>.`
   <!-- announce:end -->


<!-- shared:unattended-tasks:start -->
**Unattended runs make no `TaskCreate`, `TaskUpdate` or `TaskList` calls anywhere in this procedure.** Attended runs use the available task tools for progress as described below.
<!-- shared:unattended-tasks:end -->

<!-- shared:read-once:start -->
**Read each file once**, taking the needed slice on large files and retaining it for later steps. Re-read only if you have written to it since. A later reference to that file or a desire to double-check does not justify another read.
<!-- shared:read-once:end -->

<!-- shared:batch-independent:start -->
**Batch independent, read-only calls in one turn.** A call that consumes another's result waits for it. Serialize Git mutations, writes to the same file, and reads of a file another call writes; never run them concurrently. Group ordered shell operations with `&&` in one call so failure stops the chain.

Keep one atomic, independently revertible implementation commit per task. Batching calls never merges tasks or justifies an unnecessary read; retain the read-once rule.
<!-- shared:batch-independent:end -->

## Identify the next phase

Use preflight's response; no second query or file read. `context.phases[].status` is `completed`, `paused` (any `⏸`), or `null` (no entry). Unlogged does not prove unexecuted; reconciliation below checks that.

1. **Paused phase takes priority.** If any phase has a `⏸` entry, do NOT start a new phase. Resolve it first, and which resolution depends on the clause:
   - `⏸ awaiting manual verification` → "Resolve a paused phase", and the "Observe the `(manual)` steps" procedure it runs, are both in `${CLAUDE_SKILL_DIR}/references/manual-verification.md`: you MUST load it before you resolve the pause, and a run that resolves one never self-certifies the steps instead.
   - `⏸ blocked on an open same-unit defect` → "Resolve a blocked phase" is the only path out: it re-executes no task and ends in a CLI write, never a hand-edited header. That section is `${CLAUDE_SKILL_DIR}/references/resolve-a-blocked-phase.md`: load it when this branch sends you there, and never for a phase that is not blocked.

   Only after the entry flips to `completed` do you continue.
2. Otherwise the next phase is the lowest-numbered phase with no `completed` entry.

If all phases are already completed, report that and STOP. Recommend `/clear`, then `/esq:review <plan-path>`; offer `/esq:converge <plan-path>` for unattended review → fix, at most two step agents. `/esq:check` is an optional diagnosis for suspected drift, not a prerequisite. Architecture refresh is separate from that review loop.

## Conditional references

One load is decided here, from the phase just identified, and it goes out with the working set.

- **This phase renders user-facing UI** → `${CLAUDE_SKILL_DIR}/references/ui.md`.

A phase that renders nothing loads nothing here — the common case. Observation knowledge waits for the walk that uses it: `references/manual-verification.md` (and the `esq:visual-craft` sections it reads) loads at "Observe the `(manual)` steps" under "Execute the phase", or before resolving a pause — never in the working-set turn. A reference already read this run is not read again.

## Reconcile before executing

**Only when no phase is paused**, inspect for tasks committed before an interrupted run could log them. Use preflight's continuity anchor: `git log --oneline <anchor>..HEAD`, once. Drop metadata subjects starting `plan:`, `plan(`, `brief`, `backlog:`, `decisions:`, `epic:`, `roadmap:`, `spec:`, `merge:`, `docs(claude):` or `docs(arch):`. **A `wip(<slug>)` commit holds a stopped attempt's edits, which `/esq:advance` kept on this branch:** they are unverified and never count as task evidence for the every-task case below. The phase starts from them as it would from those edits left in the tree, and only its own verification proves them.

- **No remaining commits:** execute normally, silently.
- **Commits cover only some tasks:** report their hashes/subjects, then execute normally; the task loop recognizes already-landed work and implements only what is missing. No gate or pause.
- **An unlogged commit corresponds to every task:** run only the phase's `(auto)` verification first; implement and write nothing until it answers. All PASS → log the phase without reimplementing tasks, performing manual observation normally. The fresh `unit.open` check before logging still applies, including rows an interrupted run already filed. Any FAIL → report the failing step and execute normally; this is not the failure route for work this invocation broke.

**Both complete task evidence and passing verification are required.** Verification alone can pass before a task runs. Detection is not exhaustive: a later hand edit to the plan can move the anchor past unlogged work; disclose suspected misses, never invent evidence.

**One reconciliation per invocation.** It spends no implementation-phase budget. If its entry is completed, report it and continue into the next phase. A paused entry stops immediately. If the next phase is also reconcilable, report its hashes and stop; never reconcile a second phase in this run.

## Continuity check

Before executing, verify the plan section above the execution-log marker hasn't been modified since the most recent execution-log entry.

**Check it, don't sense it.** Take the hash from the newest entry's `**Plan committed at:**` field (in preflight's `entry` slice) and run `git diff <that-hash> -- <plan-path>`.

**No such field?** Fall back to `git log -1 --format=%h --grep='^plan(' -- <plan-path>` — build's own `plan(<slug>): …` commits, never the `plan: <slug>` authoring commit. Empty means nothing has logged yet: no continuity check is owed.

Then decide, and only escalate what genuinely needs the user:

- **No diff, or the diff is confined to the `## Execution log`** → nothing happened. Say nothing and execute.
- **The plan changed, but not in the phase you're about to run** → an expected mid-flight amendment. Note it in one line ("Phase 4's tasks were rewritten since Phase 2's log entry — not this phase") and execute.
- **The phase you're about to run changed** → show that phase's diff and ask whether to execute the current text — the only question this step may produce.


## Execute the phase

Announce: "Executing Phase N: <name>. Tasks: <count>. One commit each; the suite runs once, after the last one."

Call `TaskCreate` for each task in the phase (title: `"Task N.M — <description>"`, status: `pending`) plus one titled `"Verification"` (status: `pending`). Note each returned `id` — required for `TaskUpdate` calls below. Skip silently if TaskCreate is unavailable.

**Read the phase's working set in one turn, before the first task.** Every file the phase's tasks name, and the tests covering them, go out together as parallel `Read` calls or one chained `sed -n`/`cat` — never one file per turn. Take a slice of a large file, not all of it. A later task reads only what an edit revealed and this set lacked; a search that locates code (`grep -n`) is chained with the slice it leads to in the same call.

For each task in the phase, in order:

1. **Announce + start:** "Starting Task N.M: <task description>". Call `TaskUpdate` to set that task `in_progress`.
2. **Read first, write second.** Edit from the working set; view a file it lacks before editing it.
3. **Implement** the change. Stay within CONVENTIONS.md and the plan's stated approach. If the task renders anything a person looks at, apply `references/ui.md` (loaded under "Conditional references") before you write it; its look waits for the walk.
4. **Self-check:** Does this task's work, on its own, advance the phase's goal? If not, you've drifted — correct it under the Drift clause of the recovery contract ("On failure").
5. **Test the change — at the narrowest scope that would still catch a break.** If a "targeted" run reports the whole suite's count, the form did not narrow: use the runner's own file argument, and note the corrected form in Surprises. Run the test file(s) covering what you just touched (`vitest run <file>`, `pytest <file>::<test>`, `go test ./<pkg>/...`, `jest -t <name>`), not the whole suite. The full suite runs **once**, at the end of the phase, as `(auto)` verification. If tests fail, apply the recovery contract's task route ("On failure" below); a test still red is a failure. **Write no test the plan does not name**, unless it earns its place: `esq expertise read esq:testing-pitfalls 1`, read once before the first test this phase adds, deletes or repairs. One that does gets a line in the log entry's `verification` naming the failure it catches.
6. **Commit atomically.** Stage only files relevant to this task. Conventional-commit format (`feat`/`fix`/`refactor`/`test`/`docs`/`chore` + `(scope): subject`, imperative, lowercase, no period, ≤72 chars; body explains *why* if non-obvious). **A task whose implementation stages nothing has already landed** — expected on the execute-anyway paths out of "Reconcile before executing". Report it as already-landed and move to the next task; never force an empty commit, and never read it as a broken phase.
7. **Report + complete:** "Task N.M committed (<short-hash>). <one-line summary>." Call `TaskUpdate` to set that task `completed`.

After all tasks committed, run the phase's verification. Call `TaskUpdate` to set the Verification task `in_progress`.

Verification steps are tagged `(auto)` or `(manual)` in the plan. (If a plan predates this convention and steps are untagged, treat anything you can run as `(auto)` and anything requiring a human to observe a screen/behavior as `(manual)`.) Handle the two kinds differently:

**Before running anything — sanity-check the tags.**
If a step is tagged `(manual)` but is actually machine-executable (an HTTP request, a database query, a log check, a CLI output), **reclassify it as `(auto)` and run it yourself.** `(manual)` is reserved for a rendered screen a human or browser tool must look at; backend behavior, API responses and data state never are.

**`(auto)` steps — you run them.**
1. **Resolve an unrunnable command before running the phase's checks.** Read the named executable and its documented usage. Missing/non-executable scripts, refused argument shapes or a command targeting a different artifact than its prose are plan defects, not permission for an unrecorded substitution. Only when the step itself unambiguously names the artifact and property, correct its command at the same or greater strictness under the existing repair budget (one edit for this cause). Change only the prospective step above `## Execution log`; keep the criterion sentence, reads declarations, Branch/Origin, phase identity and historical log/proof bytes intact. Add a dated amendment beside the step — one sub-bullet line opening `*Amendment <YYYY-MM-DD> (Phase N build):*` — naming the original command, corrected command, diagnosis and why it proves the same property. Use the recovery contract's verify-before-commit order: stage the correction → capture `git write-tree` → run the corrected step once → judge the unchanged criterion → commit only on PASS. Before attributing that result to the new commit, require its tree to equal the captured tree and no uncommitted input changes; otherwise it is unproved. Carry this result into phase verification without a duplicate execution. Never relabel an earlier PASS with the correction's commit. If discovered after other checks ran, reassess their freshness under the normal rules; rerun only invalidated evidence. This is a repair, not a third verification path; load the failure/recovery procedure under "On failure" before applying it.
2. Execute each current `(auto)` step exactly as written, with **one substitution exception — a whole-repo or whole-package suite this phase's blast radius does not earn** (see Verification economy below). It spends no repair budget. Record the actual command, original command and why the wider suite could not catch anything this phase could break in `verification`. For a corrected unrunnable step, that same field records the original and corrected commands, the original criterion, diagnosis, amendment commit and observed result. A repaired plan defect is not left as an unresolved backlog candidate; any remaining defect follows the existing same-unit recovery rules. Land receives the corrected obligation and exact proof through the existing gate, never an equivalence claim.
3. For each: report ✅ PASS with evidence, ❌ FAIL with what you observed, or ⚠️ CAN'T RUN with why. **An unrunnable command with no safe correction is ⚠️ CAN'T RUN, and the phase fails** — where the step is only a command, its prose names no artifact and property, or two readings would run different checks, never invent intent or amend the criterion to manufacture a PASS. An executable check that disproves the criterion is ❌ FAIL, not an unrunnable command; repair the defect, never replace the check to turn its result green.
4. **A ❌ that is not this phase's is judged, never put to the user.** Two cases, settled by running and reading, so neither spends a repair, raises a 🔴 nor reaches the report as a question:
   - **Red the same way on the unit's `**Origin:**`.** First re-run the failing test files alone at HEAD, once (Verification economy's red-suite rule): a file green alone is a flake and never reaches the Origin. Then run only the files still red, at the Origin — the runner's own file argument, never the whole command: a whole-suite rerun to clear a handful of files is the waste this rule exists to avoid — once (a detached `git worktree` there, its untracked dependency directories linked rather than reinstalled — unless the unit changed a dependency manifest or lockfile, then installed there from the Origin's own lockfile, since HEAD's would load the wrong packages — removed afterwards; reuse an Origin reading this unit already recorded) and match failures by file and message, never by line number. When the Origin carries every failure still red alone at HEAD and nothing this unit promised covers them, the step reads "this unit adds none" and is ✅ PASS: record both counts in `verification`, the command in `verified`, and add a dated amendment beside the step — one sub-bullet line opening `*Amendment <YYYY-MM-DD> (Phase N build):*`, criterion sentence kept — naming the Origin, its count and that reading, so landing judges the same text. In that form the note leaves the phase's recorded proofs fresh; any other edit above `## Execution log` stales them. A failure the Origin lacks is this phase's ❌.
   - **Red only on what a later phase of this plan changes**, its task naming it (a button Phase 3 removes, a count Phase 4 moves): ✅ deferred to that phase, recorded in `verification` and left out of `verified`; the last phase re-proves it on the final commit (below).
5. If any `(auto)` step is ❌ or ⚠️, apply the recovery contract's phase route ("On failure"). A step still red after it — or red once the budget is exhausted — sets the Verification task `failed` and is a failure. Do NOT proceed to manual steps while any `(auto)` step is red.

**Record proof as `verified.at` and `verified.commands`.** After judging the `(auto)` steps, capture `git rev-parse HEAD` once: a full 40-character commit, never a moving ref or short hash. Record the exact commands whose complete steps you judged PASS, including any actual substitutions. PASS is the criterion, not exit 0: no-match grep can pass at exit 1. Never record a ❌/⚠️ step or invent either half of the proof.

`esq plan append-log` requires this block when a phase naming a runnable `(auto)` command completes or pauses only for `manualOutstanding`; a phase unable to supply it cannot complete.

**The plan's last phase re-proves the earlier phases' steps its unit staled, so landing finds nothing left to fix.** After this phase's own `(auto)` steps are judged, ask `esq gate verify <plan-path>` once. Run each returned `run` command whose `phase` is earlier than this one exactly once at the same HEAD, judged against the returned `step` text, as you judge your own. `reuse` commands are not run. A PASS joins this phase's `verified.commands`, and the gate reuses that proof at landing. A ❌ is this phase's to repair under "On failure", even when a later phase's edit broke it (a test file carrying a string an earlier `grep` forbids): the unit broke a check its own phase proved green, and landing spawns no agent to repair it. This adds no command landing would not run: it runs that same set earlier, while a red can still be repaired.

**Verification economy.** Verification exists to catch a break, not to demonstrate diligence:

- **Never run the same check twice.** If a task already ran a command and nothing has changed since, reuse that result and say so — don't re-run it because it appears again in the step list.
- **A targeted run includes the existing tests of every file the phase changed**, not only the tests it wrote: a route whose response or query changed is run against the suite that already asserts on that route. Leaving it out is how a later phase inherits a stale test and spends its repair budget on it.
- **A whole-repo suite runs on blast radius, not on ritual.** Decide from what *this* phase touched. A file imported outside its own package — a shared helper, a core module, a type its callers read — earns the whole suite **here, immediately**: the callers it may have broken are exactly the ones this phase's targeted tests don't name. A phase confined to its own package runs the tests related to what it changed — the runner's related mode (`jest --findRelatedTests <changed files>`, `vitest related <changed files>`) or the test files of every module it changed — never a slow whole-package suite, and the log entry names the suite it skipped and why. **The plan's last phase runs its whole-suite steps as written, never narrowed** (the plan already scoped them to the packages the unit reaches): their green proof covers the same command for every earlier phase at landing.
- **One attempt at anything slow.** Budget a single run for a suite, a build, or an app launch, and report its wall-clock cost in the log entry. Do not retry hoping for a different outcome.
- **A test run is bounded by a run you measured, never by a guess.** Wrap it in `timeout <s>`, set at about three times the wall-clock of the nearest green run (the same file's earlier run, a sibling test file in the same directory, this phase's related run), or 60 s when none is known. A new test file that hits the bound while its sibling stays green first gets the sibling's setup copied in (its mocks, providers and fixtures), not rebuilt one at a time: a render that never returns is almost always a dependency the sibling mocks and the new file does not. Each further hypothesis is a repair against the budget under "On failure". Stop a hung run by its pid. `pkill -f <pattern>` also matches the shell that runs it.
- **A red suite is diagnosed in this run, never left to a fresh agent.** Re-run its failing test files alone, once, all of them in one call (the runner's own file argument), before any Origin run. Green alone → a flake: the step is ✅ PASS on the rest, recorded in `verification` as `○ flaky <test> — red in the full run, green alone` and, unless the recovery contract deletes it, named in *Backlog candidates*. Red alone → rule 4 above (the Origin comparison), else this phase's ❌.
- **Start the slow check before the writing, not after it.** Launch the slow run with `run_in_background: true` the moment the last task is committed, draft *What got built*, *Surprises*, *Backlog candidates* and *For Phase N+1* while it runs, then read its result, fill *Verification* from it, and only then commit. **Read the result before anything is committed**: a suite that reds is a failed phase however finished the prose looks.
<!-- shared:collect-once:start -->
- **Collect a finite background check once, keeping the cache warm.** Wait under a deadline or on actual process/task completion, never with an unbounded sentinel or a tight status poll. A wait that can pass 4 minutes is taken in foreground slices of at most 4 minutes each (a wait bounded under 240 s that returns as soon as the run ends), then the output is read once: a turn idle past 5 minutes rewrites the whole context at 1.25×, a slice re-reads it at 0.1×. Use the collection primitive named by the launch result; do not assume an unavailable `TaskOutput` or `BashOutput`.
<!-- shared:collect-once:end -->
  - **Every process this phase started is confirmed gone before the execution-log entry is appended.** Process-group ownership, not a single PID.
  - **A check the harness stopped for memory pressure has no verdict yet, and is never handed back.** Stop every process this unit's runs left behind (dev servers, watchers, test workers), re-run the same command once in the foreground, and judge that run. Only a second stop reaches the user, quoting what the harness said.
  - Process cleanup does not clear the harness's task registration. A later notification, including `status: killed`, never revives work that has already concluded.

- **A red verification is never logged `completed`, however late or badly the wait was collected**; it gets a failure report.
- **Scope expensive rituals to what this phase added.** If the project's conventions prescribe a per-assertion ritual (mutation checks, deliberately breaking the source to confirm a test reds), apply it once per assertion **this phase wrote** — never to assertions that already existed, and never to the suite at large. Restore the source and confirm the tree is clean in the same breath, not as a separate pass.
- **Report the bill.** If verification took more than a couple of minutes, put the number in the log entry.

**`(manual)` steps — only for rendered UI that requires human eyes.**
A genuine manual step is one where the observable result is a browser screen, a rendered component, or a visual UX flow — something only a human *or a browser-driving tool* can judge.

**A phase that replaces a surface walks the old surface's inventory on the new one, not just the new flow:** each `kept`/`moved` row of the plan's `## Capability inventory` this phase touches is an observation from the new screen, even where the plan's step forgot to list it. A row observed missing is a FAIL.

**A phase that renders user-facing UI walks its screens whether or not it names a `(manual)` step** (`references/ui.md`, "Then look at it"); the walk is this procedure, with no step to settle when none is `(manual)`.

**Run "Observe the `(manual)` steps" in `${CLAUDE_SKILL_DIR}/references/manual-verification.md` — the full procedure, probe included** (load it now, after the last task's commit: it is loaded here, never earlier). Only the probe decides that you have no instrument, and no step is PASS before it. A `(manual)` tag on machine-readable output is an `(auto)` step (the sanity check above) and earns no load.

- No `(manual)` steps, all `(auto)` passed → verified. `TaskUpdate` the Verification task `completed`, log the phase `completed` (below).
- `(manual)` steps, all observed PASS → verified the same way. Name the instrument in the log entry. **This is the expected outcome whenever the project's resources cover this step's path — the phase does not pause.**
- A device-native `(manual)` step (install, push, haptics, camera, sensors, the OS share sheet), or one behind an account only the user holds → never a pause: it becomes a `(user)` rollout line with its artifact built, per the manual-verification reference, and the phase logs `completed`.
- `(manual)` steps left unobserved because a link the observation needs is uncovered, closing it exceeded this phase's mandate or failed inside its bound, and neither this run nor the user has observed the result → the phase is NOT done. `TaskUpdate` the Verification task `in_progress` (leave it open), log the phase `⏸ awaiting manual verification` (below), then STOP — do not advance. The next build run resolves it via "Resolve a paused phase."

## A defect against this unit is not a backlog candidate

**Out of scope means outside the shipping *unit* — every plan recording the same `**Branch:**` — not outside this phase.** A backlog row is for work that belongs somewhere else, never a place to park a defect in code this unit wrote (`D-a-defect-against-the-unit-is-not-a-row`). `esq plan append-log` blocks a `completed` entry on any undisposed 🐛/⚠️ whose `Source` names a `build:` or `fix:` step of this unit, wherever the failure lives — except a row this plan marked `Planned by` itself while a later phase of it remains, which that phase owes. So a defect in this unit's code is never a row; it is one of:

- **An ordinary omission** — a missed case, a wrong bound, a guard that does not cover what the task
  said it covers. Correct it inside this phase, in the task's own commit. It was always yours.
- **Substantive** — it needs a decision, a design, or work the plan did not buy. **The phase pauses.**
  Append the paused entry with `blockedBy` naming the rows, and stop.

A row the unit's own commit then fixes and verifies, you close:
`esq backlog set-status <B-NNN> Done --by <slug> --resolution "<the fix and its commit>"`. Accepting a defect
unfixed is a decision you put to the user as an option set — never one you take to clear the gate.

**`observed:` is only for a finding outside the promised work that this unit neither introduced nor
aggravated — and neither an untouched file nor a pre-existing failure establishes that alone.** An unchanged file proves nothing: a caller, data, configuration or interface this unit changed can break a consumer it never edited, and that is the unit's regression.
A failure that already existed may be one this unit made worse, made reachable, or promised to fix. So
file `esq backlog add --concern <concern> --layer <app|infra> --source "observed: <slug> Phase N"` only when all three hold: it fails the same way
on the unit's `**Origin:**`, nothing this unit changed reaches or worsens it, and nothing this unit
promised (`## Done looks like`, a `Planned by` row) covers it. Anything short of that, a finding you cannot
place included, is `build: <slug> Phase N`: it blocks, and is fixed or paused on as above. Never route a
regression or an unfulfilled promise around `unit.open`, and never drop or re-file a row to get a phase
past its gate. A 💡 idea never blocks, and neither does a row a finder filed (`check:`, `review:`).

## A call made for a hat is recorded, never asked

The user wears three hats: product (business rules, scope), architecture (structure, dependencies, data model, boundaries) and design (UX, states, wording, visual direction). A call this phase settles within the mandate is recorded for its hat when both hold: **(a)** that hat could reasonably have chosen otherwise, **and (b)** the result is visible to the end user or constrains later work. Everything else is ordinary work and is recorded nowhere.

- **Reversible → decide, record, continue.** Payload `decisions`, one line each: `<hat>: <what> — <why> — undo: <how>`, the hat `product`, `architecture` or `design`, the undo a concrete path (the file to change, the command to run). It renders under `**Decided for you:**`, and `/esq:review` and `/esq:land` show it to that hat. It is not repeated under *Surprises*, which keeps the divergences from the plan.
- **A one-way door (data loss, a public contract, money, an irreversible external effect) is never recorded as decided.** A call with no feasible undo is one by definition. It takes the existing missing-authority route unchanged: a 🔴 under "On failure", or the paused entry with `blockedBy` when a same-unit row names it (the section above). This adds no stop and no pause cause.
- **A capability loss is a one-way door here.** Removing, or leaving unreachable, something the replaced surface let the user do, which the plan's `## Capability inventory` does not record as `dropped — user: …`, is never recorded as decided: it takes the same missing-authority route. A call whose undo would be "restore the old component" is one by definition. A module this phase deletes or leaves without an importer that the inventory does not name, and whose capability lives on, is recorded rather than decided: add its row (`kept`/`moved` with where, or `none — <what it was for>`) to the inventory in that task's commit — an inventory row stales no recorded proof.
- **A hat call never departs from the brief's `**Norm:**`.** Where the plan leaves a user-visible shape open, the norm-following option is the call; a departure is the user's, through the plan, never decided here.

## Append to execution log

**Six steps, in this order** — rows are filed before the entry so the gate sees them.

1. **Draft the whole payload in memory, and write nothing yet** — every field of the `esq plan append-log` call below, `backlogCandidates` included.
2. **File this phase's backlog candidates first.** Run the "Capture backlog candidates" step now, ending in its own `backlog: capture candidates from phase N (<slug>)` commit. `"None."` files nothing and commits nothing — the common case.
3. **Recompute the unit's open defects** — `esq branch check <plan-path>`, once, here. Preflight's verdict predates this phase's commits and step 2's rows.
4. **`unit.open` non-empty → the paused format, `blockedBy` naming those rows, and no `completed` entry is attempted.** The CLI would refuse one. A red `(auto)` step is still a failure report and logs nothing.
5. **`unit.open` empty → the entry as drafted** — completed, or paused for `(manual)` steps still outstanding. **Before it, record the repo facts this phase verified itself** — see "Record a verified repo fact" below; chained into the `append-log` call, and none is the common case.
6. **Then the rest of the bookkeeping** — the decisions entry, then the closing proposals, both working from what step 2 already read.

**Load the bookkeeping procedures only where this phase owes work in them.** Steps 2 and 6 live in `${CLAUDE_SKILL_DIR}/references/decisions-and-backlog.md`; three branches earn that one load:

- **Candidates at step 2** — `backlogCandidates` is anything but `"None."`. Load it **before any row is filed**.
- **A registry decision at step 6** — a choice in *Surprises / decisions* that later work could break or re-litigate without knowing (a contract, data shape, repeated pattern, trust boundary, product rule, dependency). A local implementation call does not qualify; most phases have none.
- **The plan's last phase, and it completed** — the rows `/esq:plan` stamped ` · Planned by <slug>` are inspected and closed here, and that work is owed even with no candidates and no decisions. Load it and look; never report that nothing matched without having looked.

Otherwise load none of it; steps 1–5 still run exactly as written. A branch you are unsure of loads. A phase that stops at a failure reports from "On failure" and files nothing; one that recovers and reaches step 2 is judged by the three branches like any other.

`esq plan append-log` places the entry at the end of the execution-log span, above any appendix. Use the **completed** format when the phase is fully verified, or the **paused** format when `(manual)` steps remain or step 4 fired.

**Completed format** (all steps verified — no unconfirmed `(manual)` steps):

```markdown
### Phase N — completed <YYYY-MM-DD>

**Plan committed at:** <the short hash preflight computed — this exact field name, this position, always the first field line>

**Commits:** <comma-separated short hashes>

**Verified:** <written by the payload's `verified` field — see "Record proof" above; never by hand>

**Reconciled:** <only on an entry written by "Reconcile before executing" — the unlogged commits found, the `(auto)` steps that passed, and the fact that no task was re-implemented. Omit the field entirely on a phase this invocation executed.>

**What got built:** Brief 1-2 sentence summary of what's now in the codebase that wasn't before.

**Verification:** For each verification step, the result with evidence in one line. For observed UI, retain the named state, observation provenance and durable Markdown reference established by the manual-verification procedure; preserve a human confirmation even without an image.

**Surprises / decisions made during execution:**
- <Anything you decided that diverged from the plan, with a brief why>
- <Anything that broke or was harder than expected>
- (Or "None — phase executed as planned." if there genuinely were no surprises.)

**Backlog candidates:** Things outside the *unit* you noticed but deliberately did NOT do (see "A defect against this unit is not a backlog candidate" above). One line each with a type guess (🐛/✨/☑️/💡), or "None." (the common case). Each names a failure — something that breaks, for someone, under some input; polish is not a candidate.

**Rollout:** <only when this phase made a step beyond the merge necessary — a migration, env var, config, restart, backfill, flag — that the plan's `## Rollout` does not list: payload `rollout`, one imperative line each, `(user)` on a step only the user can do. `/esq:land` runs the rest after the merge. Omit otherwise.>

**Decided for you:** <only when this phase settled a call for a hat (see "A call made for a hat is recorded, never asked"): payload `decisions`, one line each `<hat>: <what> — <why> — undo: <how>`. Omit otherwise.>

**For Phase N+1:** Hand-off note. Three things max:
1. What's wired up that the next phase will rely on (files, deps, config)
2. Decisions that diverge from the plan that the next phase should know
3. Gotchas or brittle parts to watch

(If next phase can proceed exactly as planned with no notes needed: "Phase N+1 can proceed as planned, no surprises.")
```

**Paused format** (code committed and `(auto)` steps passed, but the phase is not done). Two clauses, and `esq plan append-log` picks the heading from the payload: `⏸ awaiting manual verification` when `manualOutstanding` is the only cause, `⏸ blocked on an open same-unit defect` the moment `blockedBy` is present. A payload carrying neither is refused — a pause has to say why it paused.

```markdown
### Phase N — ⏸ awaiting manual verification (<YYYY-MM-DD>)   ← or `⏸ blocked on an open same-unit defect`

**Plan committed at:** <the short hash preflight computed — same field, same position as the completed format>

**Commits:** <comma-separated short hashes>

**Verified:** <as the completed format; optional on a pause naming `blockedBy`>

**Reconciled:** <same field, same position and same rule as the completed format — a reconciled phase whose `(manual)` steps are still unobserved lands here rather than there.>

**What got built:** Brief 1-2 sentence summary.

**Auto verification:** Each `(auto)` step with its result and evidence in one line.

**Blocked by:** <only when `blockedBy` was given — written by `esq plan append-log`, never by hand: one line per same-unit backlog row that stopped the phase, as `esq branch check`'s `unit.open` names it (`B-139 (bug, Open) — <its summary>`). Omit the field entirely otherwise.>

**Manual verification outstanding:** The `(manual)` steps a human or browser/app agent must observe before this phase is done. Copy each verbatim, INCLUDING its starting state:
- [<starting state>] <step> → expected: <what the user should see>

**Decided for you:** (same as completed format)

**Surprises / decisions made during execution:** (same as completed format)
```

**The payload, exactly.** One `completed` example and one `paused` one — copy the shape, not the values:

```bash
esq plan append-log <plan-path> '{"phase":1,"status":"completed","date":"2026-08-22","planCommittedAt":"46771fd","commits":["8112bb3","6c4bbe8"],"whatBuilt":"The append-log payload is one schema constant the validator and --help both read.","verification":["(auto) node --test tests/cli/esq.test.mjs — 38 pass","(auto) ./scripts/audit.sh — exit 0"],"verified":{"at":"6c4bbe8f1a2b3c4d5e6f708192a3b4c5d6e7f809","commands":["node --test tests/cli/esq.test.mjs","./scripts/audit.sh"]},"rollout":["Run the schema migration before the new build serves traffic"],"decisions":["architecture: --help reads the schema constant rather than a copy — one source cannot drift — undo: restore the hand-written help text in cli.mjs"],"surprises":"None — phase executed as planned.","backlogCandidates":"None.","forNextPhase":"Phase 2 enforces the schema this phase published."}'

esq plan append-log <plan-path> '{"phase":1,"status":"paused","date":"2026-08-22","planCommittedAt":"46771fd","commits":["8112bb3"],"whatBuilt":"The settings panel renders the dark-mode toggle.","verification":["(auto) node --test tests/ui/panel.test.mjs — 12 pass"],"verified":{"at":"8112bb3f1a2b3c4d5e6f708192a3b4c5d6e7f809","commands":["node --test tests/ui/panel.test.mjs"]},"manualOutstanding":["[on /settings, logged in] toggle dark mode → expect: the panel repaints without a reload"],"surprises":"None — phase executed as planned."}'
```

Any key not shown is listed by `esq plan append-log --help`, which reads no file and writes none — and a payload it refuses leaves the plan byte-identical, so a wrong one costs a retry and never a corrupted ledger.

The `⏸` entry means the next build run goes through "Resolve a paused phase" before anything else. Do not write a hand-off note for the next phase from a paused entry — the next phase doesn't start until this one is confirmed.

**Record a verified repo fact.** The default is no entry. A Gotcha in the drafted `forNextPhase` becomes a fact only when this phase **observed it itself** — a command it ran, an error it hit and resolved — never one it suspects or read about. Anchor its cue "In this repo, …", cite the phase's last implementation commit, and chain one call per fact before the `append-log` call:

```bash
esq lessons add '{"kind":"fact","cue":"In this repo, <the fact, one line, ≤160 chars>","paths":["<the files it is about>"],"body":"<one paragraph: what was run or hit, and what held>","commit":"<the phase's last implementation commit, full hash>"}' && esq plan append-log <plan-path> '<json>'
```

`added: true` → its `L-<id>` joins the report; `duplicate: true` → nothing; `refuse: true` → one zone-3 line, `○ fact refused — <reason>`, then run the `append-log` call alone — a refusal never stops the phase. Stage `docs/LESSONS.md`, plus `.gitattributes` when the answer says `gitattributes: "added"`, with the execution-log commit below.

Then commit the plan file together with any newly preserved UI evidence it links, and the lesson files a fact wrote, chained in one call: `git add <plan-file-path> <new-evidence-paths> <lesson-files> && git commit -m "plan(<slug>): log phase N execution"` (omit the evidence and lesson operands when none; slug from the plan filename) — or `"plan(<slug>): pause phase N for manual verification"`, or `"plan(<slug>): pause phase N on an open same-unit defect"`, for the two paused headings. Stage only those files, so the log never commits a link to an untracked capture. **Nothing is left untracked in `docs/plans/<plan-stem>.assets/`:** only this skill writes there, so a capture there the entry does not link (an interrupted or superseded run's) is deleted in the same call (`rm -- <paths> && git add …`), never left for the user — an untracked file there stops the landing.

Once the outcome is known, read `${CLAUDE_SKILL_DIR}/references/reporting-and-stops.md` and follow exactly the matching success or pause branch. A failure never arrives here — it is reported from "On failure" below.

<!-- shared:unease-reopens-premise:start -->
**Unease reopens the premise.** When the user reacts to what was built with unease rather than a named defect ("weird", "confusing", "why two?"), first re-ask the premise: the user's job in one sentence, how the `**Norm:**` references serve it (none recorded: at most 3 searches on the job), and whether the shipped shape departs from it. Say so plainly when it does and propose the norm-following shape. How the build matches its plan comes after, and never answers the unease.
<!-- shared:unease-reopens-premise:end -->

## On failure

A failure is any of:
- A test command failed during a task
- An `(auto)` verification step returned ❌ FAIL or ⚠️ CAN'T RUN
- A `(manual)` verification step was observed to FAIL during "Resolve a paused phase" (the behavior was wrong, not merely unconfirmed)
- You discovered the plan as written is wrong (missing task, wrong order, contradicts reality)
- You hit a context budget concern (>60% used) before the phase finished

(An unconfirmed `(manual)` step is NOT a failure — it's a pause. See "Resolve a paused phase.")

Stop the phase immediately unless the recovery contract below lets this invocation repair it. Do NOT auto-revert. Nothing continues past a failure except through that contract, and a 🔴 reaches the user only for an authority they hold.

**The recovery contract — a budget of three repair edits per phase, per invocation.**
- **Two routes, one budget.** A *task test* is the narrow test of task step 5, run before that task's commit; a *phase verification* is an `(auto)` step run after every task of the phase has committed. Each invocation has a budget of three repair edits per phase, shared by both routes.
- **Spent on the repair edit.** Diagnosing costs nothing. One unit of budget is spent the moment you make a repair edit, on either route, whether the repair came from your own diagnosis or from an option the user picked.
- **Distinct causes only — a second edit against a cause this phase already spent one on is exhaustion, not a repair.** Name the cause as you spend on it; a re-labelled repeat of a repaired cause is the same cause and stops the phase. A run reaching `repairs 3/3` reports the count: the plan is the suspect.
- **Repair only inside the plan.** You repair on your own only when the diagnosed cause sits inside the task or phase as planned: approach, files and every stated criterion unchanged. A cause that needs a criterion loosened or changed, the scope changed, a stated limit exceeded or a known defect accepted is not a repair — it is a 🔴, and the attempt is spent only when its chosen option is applied.
- **A paid run lost to the instrument is not a run.** A paid run whose miss traces to the instrument judging it (its fixture, twin or contract, not the change under test) observed nothing. It counts against no run bound the plan states; its repair spends a repair edit like any other, and the run is bought again. So the worst case is the stated bound plus one run per repair edit, and re-buying a run the instrument wasted never makes the bound "exceeded".
- **A red or flaky test over a correct product: whether it earns its place comes before its repair** (the rule of task step 5). Deleting one that does not spends one repair edit, is its own commit, says why in the log entry, and corrects a step that ran only that test as an unrunnable command; it is not a loosened criterion. A criterion only that test proved is proved another way first.
- **Verify before commit.** Task route: repair, re-run the same narrow test once; green → the repair lands in that task's own commit. Phase route: repair, re-run the failing step once; green → commit the repair alone as `fix(<scope>): <cause>`, then run the phase's remaining steps. Before that commit, re-run every earlier step already judged PASS whose inputs the repair edit touched — when the repaired paths cannot show a step independent, re-run it — and keep, without re-running, the PASS of a step the repair provably did not touch; a PASS the repair could have invalidated enters `verified.commands` only once it is re-run, and a kept PASS still counts. The task route owes the same: before that task's commit, re-run any earlier task test of this phase whose files the repair edit touched.
- **An exhausted budget forbids another edit.** The budget is exhausted when three repair edits have been spent, or when the next red's cause is one this phase already repaired. Once it is exhausted, any further red in that phase — the same check again or a different one — stops the phase with no further edit and no question to apply; a 🔴 found then is printed for the next invocation, not asked. A fresh budget exists only in a new `/esq:build` invocation the user launches, and `/esq:autopilot` never retries a reported failure.
- **A failed attempt keeps everything.** Its edits stay uncommitted in the tree, every earlier task commit stays, nothing is reverted, stashed or discarded, no execution-log entry is appended and no step is recorded PASS in `verified`. The report names the uncommitted paths, the failing output, the diagnosis and the exact next action.
- **Drift.** Correcting drift (task step 4) removes only changes this task made in this invocation, by editing them back. It never runs `git checkout`, `restore`, `reset`, `clean` or `stash` on a path, never touches a path that was dirty when the task started or that another actor wrote, and stops with a diagnosis when the drift cannot be separated from that work. Drift correction is not a repair and spends no attempt.
- **Only suite narrowing is exempt from the repair budget.** Correcting an unrunnable command spends a repair and follows the prospective-amendment/proof order above. A `grep` that returns matches has run: judge those matches against the original criterion, never recast a red as an unrunnable command to replace it. Ambiguous intent stays unverified; ask only when resolving it needs user-owned authority.

The report, option set, ask, apply and recovery routes are one procedure in `${CLAUDE_SKILL_DIR}/references/failure-and-recovery.md`: you MUST load it the moment any failure condition above holds, before you write a word of the report, on every route — never reconstruct it from this list or memory. Do not load it otherwise.

## Constraints

- Execute exactly ONE phase per invocation. Never start the next phase, even if context allows. The lone exception: resolving a paused phase **by your own observation** costs no phase budget, so that run continues into the next phase (see "Resolve a paused phase").
- Reconciliation costs no phase budget, at most once per invocation (see "Reconcile before executing"); never re-implement a task whose work the tree already carries.
- **After any user confirmation (AskUserQuestion or plain text) that resolves a paused phase: update the execution log, commit, tell the user what to run next, and STOP. This is the entire session. Nothing else runs — not decisions, not the next phase, nothing.**
- Probe before you pause, always. A pause is a claim that this step's observation path has an uncovered link — make it only after `ToolSearch` and the skills listing say so, never from memory or assumption.
- Never ask the user to confirm a result you observed yourself. Report the evidence and let them veto.
- Do NOT modify files outside what the phase touches (plus the plan file's execution log)
- Do NOT skip verification, even if you "know" it'll pass
- Do NOT silently rewrite tasks. If a task is wrong, stop and tell the user.
- Atomic commits per task — never combine multiple tasks into one commit
- **no subagents** — this command is the executor and applies a chosen option itself.
- Honest reporting only. If something didn't work, say so. Never claim verification you didn't run.
- NEVER self-certify a `(manual)` verification step. Without an actual observation (a tool's output or the user's confirmation), a phase with manual steps is paused, not completed, and flipping `⏸` to `completed` on your own say-so is forbidden.
- The execution log entry is the contract with future phases. Make hand-off notes useful.
