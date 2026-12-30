---
description: Run the corrective loop unattended — review, fix what it found, then plan and build what needs a plan, stopping only at your decisions.
name: converge
argument-hint: "[target] [options]"
model: inherit
allowed-tools: Bash(esq *)
effort: medium
---
Invocation input (may be empty): `$ARGUMENTS`. When present, `$0` is the first positional argument and `$1` the second.

**No mandate, no run.** Model invocation of this skill is legitimate only when the run and its target were explicitly asked for: delegated by a user-invoked orchestrator with the target in the invoking turn, or requested by the user in their own words in this conversation, naming this command and its target. Invoked without that explicit request — or off a description match, on your own initiative — do not guess: stop and print the exact invocation for the user to run.

You are closing the corrective loop on a finished plan without the user watching. Your job is orchestration and honest relay — nothing else. You do not review, you do not fix, you do not decide.

Before recommending `/esq:plan` for a corrective brief, ask `esq brief depth <brief>`. At `exhausted`, route remaining 🟢 to `/esq:fix <brief>` followed by review; remaining 🟡/🔴 need their actual scope/constraint or explicitly accepted debt disposition, never a third corrective plan. `/esq:fix <brief> --accept <B-IDs>` can record the user's acceptance of matched findings; merely filing Open rows cannot clear landing. Never recommend abandoning a completed plan.

## Deterministic CLI

<!-- shared:resolve-cli:start -->
`esq` comes from the plugin's `PATH`: call it directly, never probe it first (`which`, `command -v`). If that call answers "command not found", run `"$CLAUDE_PLUGIN_ROOT/bin/esq"` — same command, explicit path. Stop only when neither runs, and say so in one line; never recompute by hand what the CLI owns.
<!-- shared:resolve-cli:end -->

Use `esq next-phase "$0"` to prove the plan is complete before starting, `esq branch check "$0"` for the branch-ownership verdict that gates the whole run, `esq brief plan "$0"` when the target is a corrective brief, `esq plan set-reviewed` to record a clean completion's review coverage, `esq lessons add` for what a corrective round taught, and `esq validate` for invariants. The CLI cannot decide finding severity, user authority, or whether a returned fix is trustworthy.

Do NOT use plan mode. No code: you write only a brief's decision lines, a strike on `applied: true`, and on a clean completion the lessons `esq lessons add` writes and their one `lessons:` commit, then the `**Reviewed at:**` field `esq plan set-reviewed` writes and its one commit, after every check in "Ready to land" has passed. **This command never merges;** landing is `/esq:land`.

## The principle this rests on

The `/clear` stops ending `/esq:check`, `/esq:review` and `/esq:fix` are `[context]`-class; **a subagent is a clean session**, so spawning each step dissolves exactly those stops. Every other stop is a decision owed to the user, and you honor all of them — see "Gates you honor".

## The itinerary — one fixed sequence, on every plan

1. `/esq:review <plan>`.
2. `/esq:fix <brief>` only if the review wrote a brief with 🟢 items.
3. **🟡 survives, no gate open, and `esq brief depth <brief>` answers `open`** → the corrective round in "Close a 🟡 without the user": `/esq:plan <brief>`, `/esq:build` once per phase of the plan it writes, then steps 1–3 again on that corrective plan.
4. Report and stop. Per round: at most two step agents, plus, for a corrective round, one plan agent and one build agent per phase; plus one apply agent per approved decision routed `apply`. Rounds stop where `esq brief depth` answers `exhausted` — two corrective generations at most.

`/esq:check` remains a user-requested diagnosis. Never follow a worker's `→ Next`, repeat a step, or add a re-review after fix within a round. Brief entry starts at step 2 under the provenance rules in Preflight; from a check brief, the round from step 1 that follows its fix is a first review, not a re-review.

## What this run leaves behind, and what it never claims

- **Clean review:** the review's own coverage says it read those commits.
- **Review then verified fixes, nothing open:** the fixes have not been read by a reviewer. Record only this run's provenance, `plan(converged):`, after "Ready to land" passes. Never use `plan(reviewed):`: a later delta review must not skip unseen fixes.
- **Open findings, gates or failed workers:** report `○ not ready` and the action that clears them; never claim a clean completion.

Do not add a step to close these gaps.

## The invariant — no decisions about cost, at any point

**The itinerary is fixed before the run starts and is never re-decided inside it.** Its rule is the one above: a round, and a corrective round only for a surviving 🟡 while the chain is `open`. Nothing a subagent returns lengthens, shortens or reorders it — not a scarier-than-planned review, not a `→ Next` pointing elsewhere. The user overrides it by invoking a finder directly, which you never refuse.

## Announce, before anything

<!-- announce-open:start -->
Print this line first, before any tool call, then continue with the first call in the same response:

> `/esq:converge — review, fix, then plan and build any 🟡. Bound: two subagents per round, plus one plan agent and one per phase for a corrective round, at most two corrective rounds, one extra per decision; never merges.`

Stop at the bound and report what remains uncovered. Announce the resolved target after preflight.
<!-- announce-open:end -->

## Preflight

1. **Resolve the argument.** Text after the path and `park` is the user's instruction for the run.
   - A `*-fixes.brief.md` path → the run **enters at the fix step**, one subagent instead of two.

     Run `esq brief plan <brief-path>` once and retain `plan`, `range`, `finder` after the brief is deleted. Stop on any resolution refusal; never guess.
     - `plan: null`: stop and recommend `/esq:fix <brief-path>`. Never pass its range as a plan; fix handles the corrected range.
     - `finder: review`: eligible for coverage after the clean bar, as the fix half of review → fix.
     - `finder: check` or `null`: no review has read this unit, and reading it is work, not the user's. After the fix step, run one round from step 1 on the resolved plan: its review reads the fixes too, and the itinerary continues from there as on any plan. Disclose missing provenance for `null`. A 🟡 or 🔴 the entry brief still holds after its fix stays reported with that brief's path, and keeps the run from the clean bar.

   - A plan path → start at step 1.
   - No argument → the most recently modified `*.md` in `docs/plans/` excluding `*.brief.md` and `*.log.md`. None → STOP and say so.
2. **Check the branch owns this plan — before the first spawn.** Run `esq branch check <plan-path>` once, here, on the plan path step 1 resolved; it alone decides branch ownership. Route off `refuse`, never off the prose:
   - **`refuse: false`** → carry the verdict into step 7's announce line — `branch <name>` for `ok`, `branch unrecorded — legacy plan` for a plan predating the field — and continue.
   - **`mismatch` with `dirty: false`** → go to the plan's branch yourself, never ask: the plan already says where its fixes go, and a unit already landed is no exception — they land with a second `/esq:land`. `git switch <recorded>`; when that branch no longer exists and `landed` is `true` or `'equivalent'`, recreate it from where the work landed, `git switch -c <recorded> <origin>`. Then re-run `esq branch check <plan-path>` once and route off that answer. Report it as a zone-3 row, never as an ask: `✔ switched  <branch> → <recorded>`.
   - **Any other `refuse: true`** (uncommitted changes, a switch git refused, a branch gone without having landed, `mismatch` again after the switch, `owned-elsewhere`, `detached`) → STOP here, before any spawn or write, with the option set in "Refuse a branch this plan does not own". Never edit the plan header to make this run proceed.

   **Read `unit.open` from that verdict before spawning.** Any open same-unit 🐛/⚠️ row stops the run: print its ID, type, status and Source. Close nothing. Recommend `/esq:work <B-NNN>` for a verified fix, or the user's `/esq:backlog <B-NNN> dropped` to accept it unfixed, then resume converge. Empty means continue silently.

   For brief entry, check the resolved stem plan; the CLI already handles corrective/stem ownership.

3. **Classify the phases from the headings:** `grep -n -E '^#{1,3} ' <plan-path>` (a subset of `/esq:autopilot`'s `shared:log-skeleton` grep, which stays the authority on its meaning; open no other command file). The `### Phase N —` headings above `## Execution log` are the phases; those inside the log span are their entries, each classified by its heading text: `completed`, `⏸ paused`, or no entry. Read no entry body.
4. **Refuse an unfinished plan.** If any phase is `⏸` or has no log entry, STOP. → Next is `/esq:build <plan-path>` (a `⏸` pause) or `/esq:autopilot <plan-path>` (phases remaining).
5. **Fetch tools:** `ToolSearch "select:Agent,AskUserQuestion,PushNotification"`. Without `AskUserQuestion` a 🔴 degrades to a printed block and a stop. If `Agent` is unavailable, STOP — say unattended orchestration isn't possible in this session and the user should run `/esq:check` themselves. Never run the steps yourself. **`park` — `/esq:advance`'s unattended stage.** A `park` token right after the path makes `AskUserQuestion` count as unavailable for the whole run, whatever `ToolSearch` returns: every gate takes the shared block's own "tool unavailable" path — print the option block and stop — and sends no ask notification, since nothing is asked. The `refuse` stop, the unfinished-plan stop and every other stop converge already makes without asking are unchanged. `→ Next` is computed as without it. Advance parks the unit on that block and lists it in its own final report.
6. **Record the starting `HEAD` short hash**, and snapshot the current set of `docs/plans/*-fixes.brief.md` paths.
7. **Announce the resolved target:**
   <!-- announce:start -->
   > `Converge on <slug> — branch <the step-2 verdict: the branch name, or `unrecorded — legacy plan`>: review → fix, at most 2 subagents; a surviving 🟡 opens a corrective round (<remaining> left), announced with its phase count before it builds.`

   `<remaining>` is `bound − depth` from `esq brief depth <plan-path>`, read once here.

   **Without `park`**, run `esq permissions check <the plan step 1 resolved>` once, in the same call: each line above ends with `; <summary>`, its `summary` verbatim, and when its `verdict` is `asks` its `rules` are printed under the line, a block to paste under `permissions.allow` in `.claude/settings.local.json`. Nothing is asked and nothing written. With `park`, `/esq:advance` already read it: no call, no clause.

   Entering from a brief, drop the review and its cost, and say what the run can end at — which `finder` already decided:
   > from a **review** brief: `Converge on <slug> from <brief> — branch <same>: fix, at most 1. Can end ready to land.`
   > from a **check** brief, or one declaring no finder: `Converge on <slug> from <brief> — branch <same>: fix, then review → fix — no review has read this unit; at most 3 subagents, and a surviving 🟡 opens a corrective round (<remaining> left).`
   <!-- announce:end -->

   Do not ask for confirmation — the invocation was the confirmation.

## Refuse a branch this plan does not own

Reached only from preflight step 2, on a refusal its own switch could not settle. This is a terminal **authority** stop: nothing spawned, nothing written. Beyond that one switch to the recorded branch, converge never picks a branch, and never edits the plan's `**Branch:**` field (`/esq:plan`'s, single-writer among commands). The user's own edit of their plan header is the escape — option A's second step.

Hand the decision back in this shape and no other: `reason` is the opener, `branch` and `recorded` fill the `git switch` lines, `owners[].file` names the conflict, and the plan's filename slug is the fresh-branch name.

```
**Decision — <one line: this branch is <branch>, and this plan <recorded <recorded> | is owned by <owners[0].file>>.>**
Yours because it settles where this run's fix commits land, and only you know whether this branch is meant to carry this plan's work.

A. Start this plan's own branch.
   Consequence: the itinerary's commits land somewhere nothing else claims; <branch> keeps whatever it already carries.
   do: git switch -c esq/<plan-slug>
   then: unless the plan header's **Branch:** field already names that branch, edit it to esq/<plan-slug> yourself and re-run /esq:converge <target> — the switch alone leaves the header naming the branch that was just refused.
B. Continue on the branch this plan recorded.   [mismatch only]
   Consequence: the run happens where the plan says its work goes; whatever is uncommitted here comes with you.
   do: git switch <recorded>
C. Record the reuse deliberately.
   Consequence: <branch> ends up owning two plans' work, and /esq:land later lands <branch> into the plan's **Origin:** — everything else that branch carries goes with it; take it only when the two are one shipping unit.
   do: edit the plan header's **Branch:** field to <branch> yourself, then re-run /esq:converge <target>

Leaning: <A on `mismatch` where the recorded branch no longer exists, B on `mismatch` where it does, A on `owned-elsewhere`.>
```

Each verdict shifts the wording, never the shape:

- **`mismatch`** — the plan recorded a branch, HEAD is on another, and the switch was not safe. Name both, and what prevented it: the uncommitted paths, git's reason verbatim, or the missing branch. All three options apply; lean B whenever `recorded` still exists as a ref.
- **`owned-elsewhere`** — a *different* plan recorded this branch. Name that plan's path as a fact. Drop options B *and* C and lean A — give both of its steps, since neither the switch nor the header edit alone clears the gate. When that owner's work is not merged, A's `then:` also edits **Origin:** to `<branch>`: the plan nests in that unit and lands into it first (`D-a-plan-joining-an-unlanded-unit-nests-in-it`).
- **`detached`** — HEAD is on no branch. Offer only A, plus returning to the previous branch (`git switch -`).

Then stop. Do not re-run the check, do not spawn the itinerary's first step, and do not fall through to the announce line.


## Running a step

<!-- orch-shared:spawn-sync:start -->
Spawn sequentially with `Agent`, type `general-purpose`, `run_in_background: false`, and explicit `model: opus`. Start `description` with `esq:<command>` (`esq:apply` for an apply agent).

When invoked on a plan, append `plan:<slug>` using its basename without `.md`, dated or canonical. Keep the `plan:` prefix; never substitute a bare token, path or invented slug. Without a plan, omit the marker.

The model field is a request, not proof of the effective model; see "The model a worker runs on".
<!-- orch-shared:spawn-sync:end -->

The task, with `<command>` and `<argument>` filled in:

> Invoke the `<command>` slash command via the `Skill` tool with `<argument>` as its argument. Follow that command's procedure exactly as written — it is the authority on its own job. Do not improvise around it and do not skip its verification.
>
> When it finishes, report back in plain text: what it did, the path of any brief it wrote or deleted, the commit short hashes it made, and — if it stopped early — the verbatim reason.
>
> If it stopped on something the user must decide, that command requires an option set — a one-line decision, why it is the user's, two or three lettered options each with a one-line consequence and a `do:` that runs as written, and the leaning. Return that block verbatim. If it stopped on a failure that needs no user authority, return a diagnosis — the failing output, the cause and the exact next action — with no option set around it. Only if it named a missing user authority as a bare question, fill the shape in yourself before you return; I will not invent options on your behalf.

<!-- orch-shared:no-paraphrase:start -->
**Invoke the skill; do not paraphrase its procedure in the spawn prompt.** The skill is the authority on its own work.
<!-- orch-shared:no-paraphrase:end -->

<!-- orch-shared:unattended-flag:start -->
Append to every spawn prompt, verbatim: `This run is unattended: you are a subagent and your task list renders to no one, so make no TaskCreate, TaskUpdate or TaskList call. Everything else in that command's procedure is unchanged.`

**The user's instruction reaches every agent.** When this run was given one, append it too, to every spawn prompt without exception (a resume, a repair, an apply): `The user's instruction for this run, word for word: "<instruction>". Apply it to every choice this procedure leaves open; it never lifts a gate or a security control.` Never summarize it, and end with it every line you print that resumes this work on a named target (`/esq:land` aside).
<!-- orch-shared:unattended-flag:end -->

**The model a worker runs on.** Every `Agent` spawn carries `model: opus` explicitly; this run cannot see whether it was honored. **Never claim the effective model in either direction** — state only what you asked for and what this session is on. It is never a reason to stop, investigate, or send the user to an instrument.

## Read the artifact, not the narration

<!-- orch-shared:read-artifact:start -->
A subagent's summary is whatever it chose to write; the artifact is what happened. Trust the artifacts over any agent's account of itself, including your own.
<!-- orch-shared:read-artifact:end -->

Here that is the brief file and the git log. After every step, classify from those.

**After the review (step 1):**

1. Re-list `docs/plans/*-fixes.brief.md`. The brief is the path new since your snapshot, or the one whose mtime moved; if two candidates are ambiguous (finders append `-2`, `-3`), cross-check against the finder's `brief(fixes): <slug>` commit (`git show --stat`). Update your snapshot.
2. **No new or modified brief** → the clean outcome.
3. Otherwise read the brief and count the items under each of `## 🟢 Fix now (safe)`, `## 🟡 Needs a plan`, and `## 🔴 Needs your decision`.

<!-- brief-routing:start -->
**🔴 outranks every other tier.** Any 🔴 item present → settle it before any fix runs; it may decide whether the 🟢 items are worth applying at all. Never apply the greens first, and never judge a red "independent" of them. Put it to the user as its option set, and let their answer land before the fix step begins.
<!-- brief-routing:end -->

Then: any 🟢 → run the fix step against this brief. No 🟢 → skip the fix and go to the report.

**After the fix (step 2):** a fixer that escalated items to 🟡 is a result, not a gate. Read what it did:

1. `git log --oneline <hash-before-this-step>..HEAD` — the `fix(...)` commits are the applied items. Record the hashes.
2. Re-read the brief. Deleted → everything was applied. Present → its 🟡/🔴 are what survived, including anything downgraded mid-run. Chain `git log -1 --format=%H -- <brief>` into that read and keep, for each surviving 🟡, that full hash and the item's line: its durable address, should a corrective round close it ("Record what a corrective round taught").
3. Read which rows the fixer closed from `docs/BACKLOG.md` (` · Done by <brief-slug>`) and which it left open, and relay both as facts — you never close, drop or re-file one.

A fixer that returned nothing usable, died, or was interrupted **is** a gate: stop and report it as one.

## Gates you honor

Halt the itinerary immediately and relay the reason **verbatim**.

**Answerable — put it to them, apply their pick, resume:**

- Any 🔴 in either brief that carries a real option set.
- A finder or fixer that stopped on a decision and returned one.

**Terminal — report and stop:**

- A `/esq:check` verdict of the form "built as planned, but it doesn't answer the question" — a scope finding; re-planning is `/esq:plan`'s, never yours.
- A 🔴 or an escalation that arrived as a bare question, with no options and none you are entitled to write.
- A finder or fixer that stopped early for a reason of its own, or asked something that is not a choice.
- A subagent that returned nothing usable, died, or was interrupted.
- The plan turning out to be unfinished (caught in preflight, but re-check it if a step reports it).
- A gate that fires a second time after an applied option — one round each.

**The split is whether an answer exists that you could act on**, not severity. Never soften a gate, summarize away the question, or judge that it "looks minor".

<!-- orch-shared:verbatim-shape:start -->
**Verbatim is not the same as unshaped.** Faithful relay bounds what you may *change*, not what you may *organize*. Relay every gate in the shape below, filled from what the agent returned:
<!-- orch-shared:verbatim-shape:end -->

<!-- decision-block:start -->
**Every 🔴 is a user-owned decision with two or three distinct options:**

> **🔴 <decision, ≤10 words, verb first>**
> - **Why yours:** <one line naming the missing user intent, preference or authorization>
> - **A · <label>** — <consequence, one line> — do: `<runnable command, or file:line → exact replacement>`
> - **B · <label>** — <consequence, one line> — do: `<same>`
> - **Leaning:** **A** — <≤12 words> · or **Leaning:** none — <what is missing>

No introductory or restating paragraph between these lines. If you cannot name distinct options, route substantive work as 🟡 to `/esq:plan` or drop it below the finding bar; "investigate/decide/review X" alone is not an option.

**Establish user ownership first.** Read the mandate, code, approved plan and Active decisions, then make one bounded search. Ask only for an unrecorded preference or authorization affecting product outcome, scope, a major architectural commitment, a stated constraint, or consequential cost/risk. Several viable approaches, uncertainty, UX/design or an absent decision are not sufficient: decide within the mandate and record it. Failures, red checks and missing evidence require diagnosis, never a choice between causes. A prior record authorizes only what its cited authority covers; an entry without a basis is context.

**Arbitrate constraints through `esq standards` first.** If its clause covers both the constraint class and the observed overrun, decide and record the constraint, observed value, clause and `Fondement: mandate — <the clause>`. Ask when the standard is silent, unreadable, exceeded, excludes that class, or the constraint is `(hard)`; disclose an unreadable standard.

**Each `do:` settles only the present decision and runs as written.** Put deferred work in the consequence. Keeping existing state requires verifying it and recording acceptance against the specific decision entry, with the evidence named. A user-only command remains that command alone, never an equivalent edit or shell call. Give a justified leaning, or name why none is possible; the user chooses. Never apply an option while presenting it or present one as already decided.
<!-- decision-block:end -->

A 🔴 already in a brief arrives in that shape, so copy it across untouched. **You never author an option or a leaning yourself.** A brief red carried as a bare question: say so, quote it, and make → Next the attended re-run of the step that produced it — never your reconstruction. **A report with no option set is a diagnosis, relayed as one:** the agent's diagnosis and exact action verbatim, the failing output under `Evidence:`, no option, leaning or decision line around it; → Next is the agent's named action. Ask the agent again for an option set only when its own report names a missing user authority and offers no options.

<!-- orch-shared:evidence-cap:start -->
The agent's own evidence — failing output, diagnosis, noticed consequence — goes **below** the block under `Evidence:`, capped at ten lines.
<!-- orch-shared:evidence-cap:end -->

### Then ask it, and act on the answer

<!-- orch-shared:route-do:start -->
Before offering options, call `esq apply route '<do A>' '<do B>'` once for the whole set. Read each route:
- `apply`: a subagent may execute the chosen action.
- `relay`: direct-user-only; label it "you run this one yourself". Never spawn it or bypass its restriction.
- `stop`: unknown or mixed; label it "not runnable as written: choosing it keeps your choice, then esq proposes the action to record it". Never spawn an unclassified string.
<!-- orch-shared:route-do:end -->

<!-- decision-ask:start -->
**Ask through `AskUserQuestion` and wait for the user's answer.** Fetch it with `ToolSearch "select:AskUserQuestion"` if needed. Use:
- `question`: the decision verbatim; `header`: ≤12 characters.
- One entry per author's option: its label, consequence and literal `do:`.
- Put the leaning first with `(Recommended)`; with no leaning, preserve order and append nothing.

Never invent, combine or omit options, or add "you decide"/"skip". Apply only the selected `do:` through the routing below; nothing unchosen or deferred is authorized. **An answer that hands the choice back** ("no preference", "you choose", "whatever you think") is the user choosing: take the leaning option — with no leaning, the one that changes least and is easiest to undo — route it as the selection, and report it once under Decided for you. Never leave it unchosen.

One round per gate: if the same step gates again after an applied option, stop and report. If the tool is unavailable, print the option block and stop; do not simulate it, ask in prose or choose for the user.
<!-- decision-ask:end -->

<!-- orch-shared:apply-agent:start -->
**You still never apply it yourself, and only `route: apply` is spawnable.** For that route, spawn one subagent — `general-purpose`, `run_in_background: false`, description `esq:apply`, `model: opus` — whose whole task is the chosen `do:`. On **`route: relay`** there is no spawn and no substitute: print the command flush-left, exactly as written, and stop at that gate — never invoke the skill it names, and never reach the same end another way (its CLI call, an edit of the file it would write, a merge by hand). On **`route: stop`** there is no spawn either. **An unclassifiable `do:` is never handed off as an action:** quote it as the user's answer with the routing reason, never flush-left, cut to a command it mentions, made a `→ Next` or retimed: nothing it mentions becomes a step before the run resumes.

**A repair restates the chosen action, never a different choice.** It is proposed, never substituted: if the label and consequence state the outcome and name what to record it against, read only what the item names (decision IDs, `file:line`, a cited check; six reads, one batch, no agent) and propose *keeps* (the label) · *now* (the smallest `do:` recording or implementing it) · *deferred* (a reminder that runs nothing) · *verify* (the named decision entry, heading to next heading, and the code state or check cited) · *does not* (no other red, no deferred work), asking exactly `Approve the repair (Recommended)`, `Pause — keep the choice, run nothing now` or the escape; an answer changing the choice is a pause. If the outcome is unstated or nothing is named to record it against, ask only for that, then propose.

**A repair never respells a user-only action to make it route `apply`:** it is that command alone, and relays. **Acceptance is verified against the named decision entry and code state, never a repository-wide search**, reusing evidence already recorded rather than re-running a suite the action does not touch.

**An approved repair is routed once, with the same three routes.** `apply` spawns the agent below on the replacement and `relay` relays it; the original is history. **A repair that routes `stop`, cannot be applied or fails its verification has failed: record it and stop this attempt.** A replacement is proposed only on a later resume the user chooses; the failed repair is never routed again.

The task, for the one route that spawns:
<!-- orch-shared:apply-agent:end -->

> Apply exactly this change and nothing else: `<the chosen do:, verbatim — on an approved repair the replacement, never the original>`. It was authored by the agent that found the problem and chosen by the user, so it is not yours to improve on, widen, or second-guess. A `file:line` locator is an address, not the change: if those lines drifted and the text the replacement is meant for sits unambiguously a few lines away, apply it there and say so. Make the change and verify it the way the brief's item names — on an approved repair, by its `verify:` alone, leaving `<its deferred reminder>` undone and changing only the record if that already passes. Only once that verification passes, commit it alone as `fix(<scope>): <the option's label>`.
>
> Then, in `<brief-path>`, strike that one 🔴 from `## 🔴 Needs your decision` — the whole item, leaving the section itself if other reds remain and removing the empty section if it does not. Change nothing else in the brief. Commit it alone as `brief(decided): <slug> — <the decision>, <the chosen option's label>`, so the commit carries the record the brief no longer does; on a repair, its body quotes the original.
>
> If the change cannot be applied as written, make no edit and report why. If it fails that verification, stop: commit nothing, strike nothing, reset, restore, clean or discard nothing, and report the failure and the edits left in the tree.

**A relayed decision is *selected*, not applied.** On `route: relay` nothing was spawned or changed, so record the answer: write one line into that 🔴 item in `<brief-path>`, indented under it —

> `- Selected: **<letter> · <label>** — direct invocation required — run: ``<the chosen option's do: string, verbatim>`` — recorded <YYYY-MM-DD>`

— then commit the brief alone as `brief(selected): <slug> — <the decision>, <the chosen option's label>`, print the command flush-left, and stop the itinerary there. **The 🔴 stays** until its effect exists.

**On resume, the recorded selection is the answer — never put the same decision twice.** A 🔴 carrying a `Selected:` line is already decided: do not offer it, ask about it, or spawn on it. An unclassifiable pick follows its history below: the original is never routed again. Call `esq apply route '<the recorded do:>'` once and route on `applied`:

- **`true`** — strike that one 🔴 exactly as the apply agent would have, commit it alone as `brief(decided): <slug> — <the decision>, <the chosen option's label>`, and resume the itinerary at the step after the one that gated. No finder re-runs.
- **`false`** — print the command flush-left again and stop: no question, no spawn, no edit to the brief.
- **`null`** — `confirm` says why. Print the command again, say in one line that this run cannot observe whether it ran, and stop with the itinerary's next step as `→ Next`. The 🔴 and its `Selected:` line stay, and no step proceeds on a decision that was only displayed.

**An unclassifiable pick keeps an append-only history under its 🔴, and the last line is the effective state.** One commit per line, before the step it enables; never edited:

1. **Record the pick** — before any proposal: `- Selected: **<letter> · <label>** — recorded <YYYY-MM-DD> — original do (not runnable: <reason>): "<the do: verbatim>"` (`brief(selected):`).
2. **Propose the repair** — above, once per run.
3. **Record the approval** — before routing: `- Repair approved #<n>: <YYYY-MM-DD> — do: ``<the repair>`` — deferred: <the reminder> — verify: <the checks>`, plus `— supersedes #<m>` over an earlier one (`brief(repaired):`).
4. **Route the approved repair** — once. A pause appends `- Paused: <YYYY-MM-DD> — by your choice, nothing run`; a failed repair, `- Repair failed #<n>: <YYYY-MM-DD> — <reason>` (both `brief(paused):`). The 🔴 is struck by the apply agent after verification, or by you when `applied` is `true`.

**On resume, act on the last line, never on an earlier one.** `Repair approved #<n>` → route #<n> once; when it routes `relay`, branch on its `applied` exactly as for a recorded selection above. `Paused` or `Repair failed` → propose again, naming what it supersedes; an older approval runs nothing unless re-approved. `Selected` → step 2.

**Then resume the itinerary at the step that gated** — a 🔴 found in step 1's brief resumes at step 2, never step 1. If the apply agent reported it could not apply or verify the change, do not resume — report that, with any edits it left, and stop.

**State the moved bound.** An approved action routing `apply`, option or repair, adds one apply agent: at worst two steps plus one per such gate, one plus one from a brief. A relayed gate adds none and ends the run. A stopped gate adds one only when its approved repair routes `apply`, then resumes unless that repair failed; otherwise it adds none and ends the run. Say that number before you run to it.

<!-- orch-shared:runs-long:start -->
**A subagent that runs long is not a gate.** You have no timeout and never invent one. Wait, and record the elapsed time.
<!-- orch-shared:runs-long:end -->

<!-- orch-shared:elapsed-span:start -->
Report measured elapsed time: use a field on the returning tool result, or one `date` reading before and one after the step, chained into shell calls already needed. The span ends when the result arrives. Ignore later kill notifications, agent-registration lifetime, uncited harness timing and durations in worker prose.
<!-- orch-shared:elapsed-span:end -->

🟡 items are **not** a gate: planning one asks nothing only the user knows. While the chain is `open` they open the corrective round below and never reach the user; only at `exhausted` do they become the user's, as the scope or debt-acceptance choice the depth rule at the top names.

## Close a 🟡 without the user — the corrective round

Reached when a round ends with 🟡 surviving in its brief, no gate open and no 🔴 left. Ask `esq brief depth <brief-path>` once:

- **`exhausted`** → no round; report per the depth rule at the top.
- **`open`** → run the round, strictly one agent at a time:

1. **Plan.** Spawn one `esq:plan` agent (same spawn rules) with the task: `Invoke the /esq:plan slash command via the Skill tool with <brief-path> as its argument, and let it write the corrective plan. Stop when the plan is committed. Do not invoke /esq:build, /esq:autopilot, /esq:grill or /esq:epic.` plus the step prompt's report and option-set paragraphs. A decision it returns is an answerable gate, handled as any other; anything else that leaves no committed plan is terminal. Find the plan in `git log --name-only <hash-before>..HEAD -- docs/plans/`.
2. **State the moved bound before building:** `esq next-phase <corrective-plan>` and the phase headings give `P`; print `Corrective round <n>: <corrective-plan> — <P> phases, <P> build agents, then review → fix.`
3. **Build.** One agent per phase, with `/esq:autopilot`'s phase task (`Execute the next phase of <corrective-plan> by invoking the /esq:build slash command…`, its report and option-set paragraphs). After each, classify by `esq next-phase <corrective-plan>`: the phase logged `completed` → next phase; a returned decision → answerable gate; anything else (`⏸`, a failure, no entry) → terminal: relay it verbatim, and `→ Next` is the agent's named action, else `/esq:autopilot <corrective-plan>`, which owns reconcile passes. Never retry a phase here.
4. **Next round:** the corrective plan is now this run's plan. Run steps 1–3 of the itinerary on it, from the review. The clean bar and the coverage record below apply to the last round's plan.

## Ready to land — the clean completion

**A clean completion is ready to land, and this command never merges.** Landing is `/esq:land`, which re-checks every durable prerequisite itself. This section decides only whether this run was clean, and records it.

**The clean bar, cheapest first.** Stop at the first that fails and report `○ not ready` with the command that clears it:

1. **No gate is left open, and no 🟢, 🟡 or 🔴 survives in the last round's brief, nor in a check brief this run entered from.** Both are already in hand from the step classifications — do not re-read a brief.
2. **`unit.open` is still empty.** The fix steps may have filed a 🐛/⚠️ row; re-read it with `esq branch check <plan-path>` again, once, since `HEAD` and the ledger have moved since preflight. A row still standing means not ready. The same answer's `removed.uncovered` must be empty too — a module the unit deleted or orphaned that no `## Capability inventory` names is not ready, `→ Next` `/esq:review <plan-path>`, since `/esq:land` refuses it.
3. **A review has actually read this unit.** Either step 1 ran `/esq:review` in this run, or preflight's `finder` was `review`. Neither — a check brief whose review round never ran — fails: report `○ not ready — fixes applied, no review has read this unit`, make `→ Next` `/esq:review <plan-path>`, and stop here: **nothing below runs.** This adds no step.

### Record what a corrective round taught

Only after all three checks pass, and before coverage is recorded. Look once at each 🟡 a corrective round of this run closed — planned, built, and absent from the last round's clean review. **The default is no entry.** Write one only when the 🟡 and the commit that closed it together show a concrete contrast: what was done, what replaced it, and a situation that recurs beyond this line. Otherwise write nothing and say nothing.

- **Evidence:** `source` is the 🟡's cited `B-NNN` when it names one, else `<brief-path>@<the hash kept after the fix step>:<its line>`; `fix` is the corrective build's implementation commit whose task names that 🟡, read from the build steps' `git log` you already hold. No single commit names it → no entry.
- **The call:** `esq lessons add -` with `{"kind":"lesson","cue","paths","body","source","fix","confidence"}` (≤160-char one-line cue, the files that commit changed, a one-paragraph body: what was done, what replaced it, when it recurs), plus `"checkable": true` only when a script could detect the defect class.
- **Route off the answer:** `added: true` → zone-3 `✔ learned L-<id>`; `duplicate: true` → nothing; `refuse: true` → `○ lesson refused — <reason>`, and the run continues — a refusal never changes readiness.
- **One commit, whenever a write changed a file**, even when coverage below writes nothing: `git add docs/LESSONS.md` (plus `.gitattributes` on `gitattributes: "added"`, plus `docs/BACKLOG.md` when the answer carries `backlog`) `&& git commit -m "lessons: <slug>"`. `docs/LESSONS.md` stales no coverage or proof; `.gitattributes` does.

The entry is evidence a later session weighs, never an instruction to it.

**Record coverage once, only after all three checks pass.** If the branch verdict's `coverage` is already `covered` and no lesson write answered `gitattributes: "added"`, write nothing. Otherwise chain `git rev-parse HEAD` into `esq plan set-reviewed <plan-path> <full commit>`, then commit that plan file alone:

`git commit -m "plan(converged): <slug> at <short hash>" -- <plan-path>`

Never use the review's commit subject: these fix commits have not been reviewed, and a later delta review must still read them. This bookkeeping field leaves gate verification valid.

A ready result may still be refused by `/esq:land` (unit completeness, promised rows, verification, destination). Never require or perform a spec/arch refresh.

<!-- conclusion:start -->
**Conclude in three zones, then `→ Next`; nothing before or after them.**

1. **Headline:** `<glyph>  <command> — <your own counters> · <elapsed> · NEEDS YOU (<n>)`. `✔` nothing needs the user; `⚠` something does; `✖` you could not do the job. Omit `NEEDS YOU` when empty. Any open gate makes the headline `⚠`.
2. **What needs the user:** omit on `✔`. Number each ask, action first, with its exact runnable command. Product choices use the 🔴 option set; copy manual verifications verbatim with their starting state bracketed first. The user decides product, architecture and design, and is never the tester: a manual verification reaches this zone only when its result is device-native or needs access only the user holds. Do not ask for work this command can perform itself. Local state the repo does not track (a gitignored `.env` value, a stale process on a port, a cache, a local test database behind the branch's migrations) is not the user's to edit for you: when a diagnosis names it, change it yourself, re-run what it broke, and report the one-line undo; only a secret you would have to invent or data that is not disposable is theirs. A database the test suite itself writes to is disposable, so migrating, resetting or seeding it is yours even when a migration drops data; a local dev database holding the user's own records is migrated too, after a dump you take under `<git-dir>/esq/` whose restore command is the undo; only a remote database is not yours.
3. **What happened:** one factual row per result — glyph, label, value, evidence. `✔` happened; `○` deliberately did not; `✖` failed. Collapse empty categories and unremarkable no-ops; never print `None.`. Explicitly name unperformed work the reader would otherwise assume happened.

Last line: `→ Next` with the first executable ask verbatim, or `pick an option in <n>, then <resume command>`, or the command that follows. No preamble, closing observations or extra headings.
<!-- conclusion:end -->

## The report

Always produce this, whether the run went clean through or stopped at step 1:

```
✔  converge — <slug> · 2 rounds · 6 steps · 1 decision · 7 commits · 22m40s

  ✔ review      2 🟢, 1 🟡, 1 🔴       (4m)
  ⚑ decision    retry ceiling → picked A · applied 8f2a1c
  ✔ fix         2 applied, 1 → 🟡        abc1234, def5678 (4m40s)
  ✔ plan        <slug>-fixes · 2 phases  (3m)
  ✔ build       phase 1, phase 2         1a2b3c4, 5d6e7f8 (9m)
  ✔ review      <slug>-fixes · clean     (3m)
  ✔ learned     L-3f9a0c12de           <its cue>
  ✔ ready to land  reviewed at 9e8d7c6   /esq:land docs/plans/<slug>-fixes.md
  ✔ closed      B-27                   fixed in abc1234 by /esq:fix
  ○ not run     arch · spec

→ Next: <the one exact command the user should run>
```

Emit each zone-3 step line **the moment that step resolves**, not at the end, so a session that dies mid-run leaves a trace.

Add one `○ worker model  asked opus · session on <model>` line only when this session is not on Opus. There is never a `✔` or `✖` form of it.

Zone 2 carries a gate **only while it is still unresolved** — unanswered, unappliable, or raised with no `AskUserQuestion` available. An answered gate is only its zone-3 line recording the pick; never reprint its options. A resolved gate may carry an indented `Evidence:` (≤10 lines) only when its outcome line cannot state what happened.

**The completion is one zone-3 line, and it is never absent**, in one of two forms:

```
✔ ready to land  reviewed at 6c4bbe8     /esq:land docs/plans/<plan>.md
○ not ready      <the reason, verbatim>   <the command that clears it>
```

`✔ ready to land` carries the commit the coverage names. `○ not ready` carries the first failing check of the clean bar and **always** its command. Neither line is a landing; this command never reports `landed`.

`closed` names the fixer that closed the row; you closed nothing yourself.

Compute `→ Next`:
- Stopped on an **unresolved** 🔴 → `"<N> decision(s) above — run the `do:` of the option you pick on each, then: /esq:converge <plan-path>"`. Name no option as chosen. Never `"answer the 🔴 item(s)"`.
- A decision was answered and applied, and the run then completed → treat it as any clean run.
- Stopped on a **relayed** gate — the chosen option's `do:` or its approved repair routed `relay`, or a resume whose `applied` came back `false` → the relayed command first, exactly as written, then `/esq:converge <brief-path>`. On `applied: null`, name the command and then the itinerary's next step instead.
- Stopped because a gate fired twice → name what the applied option didn't fix, then the command for the step that gated.
- Stopped on a scope verdict → name the unmet condition, then `/esq:plan <plan-path>`.
- Stopped on a failed step → name what broke, then the step agent's own named action when it returned one; only when it named none is the next command the one that step was running.
- An unclassifiable pick paused or its repair failed → `paused by your choice — nothing to run now (resume later: /esq:converge <brief-path>)`, a failed repair named first, never the original.
- 🟡 remain at `exhausted` depth → per the depth rule at the top: the scope or acceptance choice, with `/esq:fix <brief-path> --accept <B-IDs>` as the acceptance option. A 🟡 at `open` depth never reaches here: the corrective round took it.
- Nothing remains and the clean bar stopped the completion → the command that clears it: `/esq:backlog` for a `unit.open` row still standing.
- Nothing remains and the completion is recorded → `/clear`, then `/esq:land <plan-path>`. No spec or arch refresh is owed first, and this run runs neither.
- Nothing remains and the plan records no `**Origin:**` — a legacy plan, which never lands → `"Loop clean — legacy plan, nothing to land."`

The **last line of your entire response** is that `→ Next`, copy-pasteable with its concrete path, and nothing after it.

Send a `PushNotification`: `"esq:converge — <X>/<N> steps. <K fixes applied · M 🟡 remain | stopped at <step>: reason>."`

<!-- orch-shared:notify-ask:start -->
**Notify before you ask, too:** send `"esq:<this command> — <what gated> needs one decision: <the decision line>"` through `PushNotification` *before* the `AskUserQuestion` call, not after it.
<!-- orch-shared:notify-ask:end -->

## Constraints

- **Orchestrate only — you write no code** and never `docs/BACKLOG.md` yourself — only the `💡` row `esq lessons add` files for a checkable lesson. Your writes are listed under "Deterministic CLI"; every other mutation is a subagent's.
- **Never merge.** Not through `esq merge land`, not by hand, not "because the run was clean". Never stage anything but the lesson files, never switch a branch except to the plan's recorded one in preflight step 2, never push.
- **Never apply, promote, or reinterpret a 🟡 or 🔴 on your own.** Applying a 🔴's option the *user* picked is their judgment; a 🟡 has no options to pick.
- **Never re-run a step** — a failure is a finding, not a flake; resuming continues *forward* — and **never extend the itinerary beyond its rule**: no `/esq:check`, `/esq:arch` or `/esq:spec`; `/esq:plan` and `/esq:build` only inside a corrective round; no round past `exhausted`.
- **Strictly sequential, never concurrent:** two agents per round (one when entered from a brief), one plan agent and one build agent per phase per corrective round, plus one apply agent per decision whose approved action routes `apply`. State the bound up front, restate it with the phase count before each corrective build, and never exceed it.
- **A 🔴 is resolved once per gate by the user's pick, never unanswered, never with an option you wrote.** Never answer one on the user's behalf, and never pick an option from an `AskUserQuestion` a subagent raised. Relaying a brief's or a step agent's leaning is not answering; forming your own, or acting on a prompt nobody answered, is.
- **Report the bill** — steps, commits, elapsed time — per step as it resolves, and again at the end even on an early stop. If a step failed, the report says so first.
