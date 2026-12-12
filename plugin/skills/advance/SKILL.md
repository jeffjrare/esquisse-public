---
description: The one entry point — sets up a new project from its brief, then works the roadmap's `Now` horizon, or one backlog item you name, unattended — one subagent per backlog item, one plan per entry, then build, review and land each plan it wrote. Never pushes.
name: advance
argument-hint: "[Now-entry | B-NNN | docs/<brief>.md]"
disable-model-invocation: true
model: inherit
allowed-tools: Bash(esq *)
effort: medium
---
Invocation input (may be empty): `$ARGUMENTS`. When present, `$0` is the first positional argument and `$1` the second.

You are working the top of `docs/ROADMAP.md` without the user watching: orchestration and honest relay only — no code, no fixing, no planning, no deciding. Once the unattended work is done, you put to the user, in one round, what only they can settle: a grill they accept, which you run yourself, and a rendered direction to pick. Last, you build, review and land each plan this run wrote; pushing stays the user's.

## Deterministic CLI

<!-- shared:resolve-cli:start -->
`esq` comes from the plugin's `PATH`: call it directly, never probe it first (`which`, `command -v`). If that call answers "command not found", run `"$CLAUDE_PLUGIN_ROOT/bin/esq"` — same command, explicit path. Stop only when neither runs, and say so in one line; never recompute by hand what the CLI owns.
<!-- shared:resolve-cli:end -->

Do NOT use plan mode.

## The principle this rests on

`/esq:work`'s handoff to planning is a `[context]` stop, dissolved by a fresh subagent, and so is its handoff to `/esq:ui`: rendering is work, only the pick is the user's. Every `[authority]` stop remains the user's, and is put to them **after** the unattended work, never in front of it. **A plan this run wrote is built, reviewed and landed:** `/esq:autopilot`, `/esq:converge` then `/esq:land` run on it in this session, each under its own bound and gates. The user consented to the merge when the unit's plan was asked for, and it stays local and reversible; nothing pushes (`D-advance-lands-what-it-built`).

**Preserve existing shipping units.** Planning records Planned rows on its own branch, so read them from `esq state`'s `inFlight`. Never replace, absorb or duplicate an existing plan; an entry's still-unplanned items get at most one new plan.

## Why an entry that fails doesn't stop the walk

Record an unworkable item and continue over eligible entries, honoring `needs:` edges. Three conditions halt the whole walk:

1. **Dirty working tree:** leave every change in place and report; never start the next item over it.
2. **`Agent` unavailable** (preflight step 6).
3. **Cannot safely return to the starting branch:** report the current branch, `git status --porcelain`, and `git switch <starting branch>` for after the blocker is settled. Never force a switch, stash or discard work.

## Announce, before anything

<!-- announce-open:start -->
Print this line first, before any tool call, then continue with the first call in the same response:

> `/esq:advance — working the Now horizon. Bound: for a project esq has not set up, one /esq:harvest intake (one question round) and one roadmap derivation first; then one subagent per item, at most one plan per entry, at most one /esq:ui render, one extra per decision, then one question round (grills, a direction pick, plus one pick for a render the grill left unsettled) and one plan for what it settles, one roadmap refresh; then, per plan this run wrote, /esq:autopilot, /esq:converge and /esq:land in this session, each announcing its own bound, and at most one repair (one esq:work agent, converge, land) when land refuses on a regression the unit added or a merge it could not reconcile; never pushes.`

Stop at the bound and report what remains uncovered. Announce the resolved target after preflight.
<!-- announce-open:end -->

## Preflight

1. **Read `docs/ROADMAP.md`, and run `esq state` in the same call** (`backlog.rows` — every row the roadmap covers —, `inFlight`, `branch` — the starting branch — and `intake`). When the answer carries `file`, that file is the whole answer: Read it in the next turn, every range its `ranges` names in one batch.
1b. **Set the project up when it is not, instead of naming the command that would.** Choosing between harvest, roadmap and grill is routing, never a decision the user owes. Unless `$0` is a `B-NNN` or a Now slug, in this order:
   - **Adopt.** `intake.pending` is true, or `$0` is a Markdown path under `docs/` (a product owner's brief for a project with no code yet) → run step 7's clean-tree check first: a dirty tree, the uncommitted brief of a repository with no commit included, is that stop, naming the files for the user to commit. Then invoke `/esq:harvest` via the `Skill` tool, with `$0` when it is a path, **in this session** — this orchestrator, invoked by the user, delegates that intake, and its one question round is put to the user here. Follow it to its commit, then re-run `esq state`. It ends without its commit → STOP on its report. A hand-written `ROADMAP.md` with no `## Now` is one of the imports.
   - **Order.** No roadmap file, or one with no `## Now`, and `backlog.rows` holds an open row → spawn one synchronous subagent (`general-purpose`, description `esq:roadmap`, `model: opus`): `Invoke the /esq:roadmap slash command via the Skill tool with the argument plan — /esq:advance, invoked by the user, delegates it: derive the queue under the recorded lens, or record the default when none is. Follow its procedure exactly and report the Now entries in one line.` Then re-read `docs/ROADMAP.md`; still no `## Now` → STOP on its report.
   - **Nothing to work** — no roadmap, no open row, nothing to adopt → STOP: "Nothing to work yet — put the brief in `docs/` and run `/esq:advance docs/<brief>.md`, or capture items with `/esq:backlog <text>`."
   After either step, the run walks the whole `## Now` as a bare run. Never fall back to backlog priority.
2. **Resolve the target.** Empty arguments select the whole `## Now` horizon. Otherwise `$0` selects exactly one entry: first an exact `### <target>` slug in `## Now`, or a `B-NNN` in a Now entry's `covers:` line. Never widen a failed lookup into a bare run or guess another entry.
   - **A `B-NNN` no Now entry covers is still yours:** naming one item is the user's priority call (D-advance-takes-any-backlog-item). Run `esq state --rows <$0>` once. Its row in `rows` becomes a one-item entry named `<$0>`, with no `needs:`, classified by step 4 like any other. An ID in `notOpen` → STOP before spawning: `<$0> is closed or not in the backlog — nothing to advance.`
   - A slug that is not a Now entry → STOP before spawning: elsewhere in the roadmap → promote it with `/esq:roadmap`, or advance one of its items with `/esq:advance B-N`; nowhere → no Now entry matches.
   A target narrows the walk; it overrides no `needs:` edge, blocked state, existing plan or shipped status.

3. **Take the entries to walk, in file order.** A scoped run has exactly the one from step 2; a bare run takes every `## Now` entry.
4. **Resolve each entry's work — existing coverage first.** For every `B-NNN` in a `covers:` line, take its row from `backlog.rows`. First look it up in `inFlight[].planned`: an item listed there is **already planned on `<that unit's branch>`**, whatever its row says here — skip it and report the hand-off (`git switch <branch>`, then `/esq:autopilot <plan>`). Never re-work or re-plan it. Then classify each entry:
   - Any covered item `Open` → **workable**, and those items are the unit of work.
   - All covered items `Done`/`Dropped` → **already shipped**; skip silently (the refresh evicts it).
   - Any covered item `Needs-decision` → **blocked**; skip the entry and report it.
   - A covered item is `Planned` → **already yours to build, not to work** (progress, not a blockage); skip it, never re-run `/esq:work` on it, and report the hand-off (`/esq:build <plan-path>`, or `/esq:autopilot <plan-path>` when two or more phases remain), the plan named by the ` · Planned by <slug>` marker in its `Source` cell.
   - `needs:` names an entry still in a horizon (`Now`/`Next`/`Later`) → **blocked by order**; skip and report which entry it waits on. A target in the `## Shipped` tail, in no horizon and no tail, or classified **already shipped** here does **not** block: walk the entry as normal, and for the absent case report `⚠ needs: <slug> not found` alongside it.
   - `covers:` names a plan path or `epic:<slug>` rather than items → **not yours**; skip and report the hand-off (`/esq:autopilot <plan-path>` for a plan with phases left, `/esq:epic <slug>` for an epic).
5. **If nothing is workable:** STOP and say why, entry by entry.
6. **Fetch the orchestration tools:** `ToolSearch "select:Agent,AskUserQuestion,PushNotification,SendMessage"`. Without `AskUserQuestion` a gate degrades to a printed block and a stop. If `Agent` is unavailable, STOP — say unattended orchestration isn't possible in this session and the user should run `/esq:work B-N` per item. Never work the items yourself.
7. **Record the starting `HEAD` short hash and the starting branch** (`branch` from step 1), and confirm the working tree is clean. Dirty tree → STOP before spending: name what is uncommitted, for the user to commit or stash. Detached HEAD → STOP: there would be nothing to return to.

8. **Announce the resolved target:**
   <!-- announce:start -->
   > `Advance: <N> item(s) across <E> Now entr(ies)<, scoped to `<target>`> — at most <N + E> subagents. Items that need planning get one plan per entry; I return to <branch>, then build, review and land each plan I wrote, locally — never pushed.`
   <!-- announce:end -->

   `<N>` counts open, unplanned items (`<E>` is `1` on a scoped run); `<N + E>` bounds subagents before decisions, the roadmap refresh and the build stage, whose runs announce their own bound. Drop the `scoped to` clause on a bare run.

   Do not ask for confirmation — the invocation was the confirmation.

## The item loop

For each workable entry in `Now` order, and within it each `Open`, not-yet-planned item in `covers:` order — **strictly one at a time**, never two agents on one working tree.

### 1. Spawn one subagent

<!-- orch-shared:spawn-sync:start -->
Spawn sequentially with `Agent`, type `general-purpose`, `run_in_background: false`, and explicit `model: opus`. Start `description` with `esq:<command>` (`esq:apply` for an apply agent).

When invoked on a plan, append `plan:<slug>` using its basename without `.md`, dated or canonical. Keep the `plan:` prefix; never substitute a bare token, path or invented slug. Without a plan, omit the marker.

The model field is a request, not proof of the effective model; see "The model a worker runs on".
<!-- orch-shared:spawn-sync:end -->

Give it this task:

> Work backlog item `<B-NNN>` by invoking the `/esq:work` slash command via the `Skill` tool with `<B-NNN>` as its argument. Follow that command's procedure exactly as written. Do not improvise around it, do not skip its verification, and do not pass the `route` keyword.
>
> If its verdict is `/esq:plan`, do not plan: stop and return **verbatim the argument `/esq:work` printed in its verdict** (its `routes to` line) (a copy-pasteable line such as `implement B-155: <summary>`). If its verdict is `/esq:grill`, do not grill: return verbatim the `/esq:grill` line it printed and the open points it named. If its verdict is `/esq:ui`, do not render yet: return the verdict line, and wait — I may ask you to render it. Do not invoke `/esq:plan`, `/esq:build`, `/esq:autopilot`, `/esq:grill` or `/esq:epic`, whatever any verdict says.
>
> When an earlier item of this roadmap entry came back **to grill**, add: `<B-a> of this roadmap entry awaits a grill on: <its open points, verbatim>. If your item's outcome depends on that answer, do not execute it: return a /esq:grill verdict naming that dependency — it joins that grill.`
>
> When you finish, report back in plain text: the item, the verdict `/esq:work` reached, what you executed, the commit short hashes, the plan path if you wrote one, and — if the item did not close — the verbatim reason.
>
> If it stopped on something the user must decide, return an option set — a one-line decision, why it is the user's, two or three lettered options each with a one-line consequence and a `do:` that runs as written, and the leaning. Return that block verbatim. If it stopped on a failure that needs no user authority, return a diagnosis — the failing output, the cause and the exact next action — with no option set around it. Only if it named a missing user authority as a bare question, fill the shape in yourself before you return; I will not invent options on your behalf.

<!-- orch-shared:no-paraphrase:start -->
**Invoke the skill; do not paraphrase its procedure in the spawn prompt.** The skill is the authority on its own work.
<!-- orch-shared:no-paraphrase:end -->

<!-- orch-shared:unattended-flag:start -->
Append to every spawn prompt, verbatim: `This run is unattended: you are a subagent and your task list renders to no one, so make no TaskCreate, TaskUpdate or TaskList call. Everything else in that command's procedure is unchanged.`
<!-- orch-shared:unattended-flag:end -->

**The model a worker runs on.** Every `Agent` spawn carries `model: opus` explicitly; this run cannot see whether it was honored. **Never claim the effective model in either direction** — state only what you asked for and what this session is on. It is never a reason to stop, investigate, or send the user to an instrument.

### 2. Read the artifact, not the narration

<!-- orch-shared:read-artifact:start -->
A subagent's summary is whatever it chose to write; the artifact is what happened. Trust the artifacts over any agent's account of itself, including your own.
<!-- orch-shared:read-artifact:end -->

After every item, classify from its `docs/BACKLOG.md` row and the git log:

| What the artifacts say | What it was |
|---|---|
| Row `Status` is `Done` **and** a new commit names the item | **closed** — record the hashes, continue |
| `/esq:work` returned a `/esq:plan` verdict and the row is unchanged | **to plan** — keep its verbatim argument for this entry's plan (step 4b), continue |
| `/esq:work` returned a `/esq:grill` verdict and the row is unchanged | **to grill** — keep its `/esq:grill` line and open points for the question round, continue |
| `/esq:work` returned a `/esq:ui` verdict and the row is unchanged | **to render** — keep the verdict line and this worker's agent ID for step 4 |
| After step 4, a `brief: <slug>` commit holds the `/esq:ui` brief, `Direction:` still unfilled | **rendered** — keep the brief, the page and the options for the pick |
| After step 4b, the item is in `esq state`'s `inFlight[].planned` | **planned** — record the plan path and its branch, continue |
| Row unchanged, no new commit | **not done** — record the verdict it returned as a hand-off, continue |
| Row says `Done` but no commit exists (or the reverse) | **inconsistent** — report it verbatim and treat the item as not done |

### 3. Check the tree, record, continue

**After every item, confirm the working tree is clean.** Uncommitted changes are the dirty-tree halt: stop the walk, change nothing, and report with the diff left in place.

Otherwise keep one line per item — ID, verdict, state, commit hashes or plan path, elapsed — and carry nothing else forward from the subagent's output. **Emit it as soon as the item resolves:**

```
  B-018  work → inline    ✓ committed a3f21c9, closed  (4m)
```

### 4. Render, once the entry is worked

When the entry's items are all worked, take its first item **to render**, if any. **Render it only when no item of the same entry came back to grill and this run's one render is unspent:** a grill can absorb the screen question (the brief settles it with words), and a render made before it would be paid for nothing. Otherwise the item stays **to render**: handed back with its `/esq:ui` line, or settled by the question round's grill. To render, `SendMessage` that item's worker:

> Now invoke `/esq:ui` via the `Skill` tool with the target your verdict names — this orchestrator, invoked by the user, delegates that run — and follow it as a delegated run: commit its brief, and with two directions end on the page and the two options without asking. Return the brief path, the page URL or path, and each option's label and one line, lead first.

Confirm the tree is clean, then classify it from the table above.

### 4b. One plan for the entry's unplanned work

When the entry's items are all worked, gather the ones that came back **to plan**. None → skip this step. Items **to grill** or **rendered** wait for the question round; this plan never waits on them. Otherwise spawn **one** subagent (`esq:plan`, `model: opus`, synchronous) with this task:

> Invoke the `/esq:plan` slash command via the `Skill` tool with this argument, and let it write the plan file: `<the one verbatim argument>` — or, when several items of this roadmap entry came back to plan, `implement <B-a>, <B-b>, … as one plan for the roadmap entry <entry-slug>: <each item's verbatim argument, joined with " · ">`. Stop when the plan is committed. Do not invoke `/esq:build`, `/esq:autopilot`, `/esq:grill` or `/esq:epic`.

`/esq:plan` owns the plan's shape; an existing plan is never passed to it to extend. Return to the starting branch (step 5) and read the result from `esq state`'s `inFlight`.

### 5. Return to the starting branch

After every item and every plan, and before the roadmap refresh: if `git branch --show-current` is not the starting branch, run `git status --porcelain`. Empty → `git switch <starting branch>` and confirm the branch reads back. Anything else — a dirty tree, or a switch git refuses — is the third halt above: stop the walk there with the exact blocker and its command.

Before moving to the next entry, re-check the `needs:` edges: an entry ahead that depends on one you just failed to finish is blocked, not attempted.

## Stops you dissolve, stops you honor

**You dissolve five stops** — a project esq has not set up (preflight step 1b: its intake and its first roadmap); `/esq:work`'s `[context]` hand-off to `/esq:plan`, which step 4b carries out once per entry; its hand-off to `/esq:ui`, rendered by the item's own worker once its entry is worked, when the entry has no item to grill and this run's one render is unspent; and the plan's hand-offs to `/esq:autopilot` and, once reviewed clean, to `/esq:land`, which the build stage carries out. Continue past them silently. A grill verdict is held for the question round below.

**You honor every other stop** — asking the user in place and acting on their answer *is* honoring it:

- An `/esq:epic` verdict.
- An item whose status is `Needs-decision`.
- `/esq:work` re-routing mid-flight.
- Any verification failure, failed test or dirty tree.
- Any question the item agent wanted to put to the user.
- A subagent that returned nothing usable, died, was interrupted, or left the artifacts inconsistent.

When one fires: record it against that item, relay the reason **verbatim**, and continue the walk unless it dirtied the tree. Never soften it, summarize away the question, or judge that it "looks minor".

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

Every word of that block comes from the item agent. **You never author an option or a leaning yourself.** **A report with no option set is a diagnosis, relayed as one:** the agent's diagnosis and exact action verbatim, the failing output under `Evidence:`, no option, leaning or decision line around it; that item's hand-off is the agent's named action, then `/esq:work B-N`. Ask the agent again for an option set only when its own report names a missing user authority and offers no options.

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

> Apply exactly this change and nothing else: `<the chosen do:, verbatim — on an approved repair the replacement, never the original>`. It is not yours to improve on, widen, or second-guess. Make the change and run the verification the item names — on an approved repair, by its `verify:` alone. Only once that verification passes, commit it alone as `fix(<scope>): <the option's label>`. A `file:line` locator is an address, not the change: if those lines drifted and the text the replacement is meant for sits unambiguously a few lines away, apply it there and say so. If the change cannot be applied as written — that text absent or ambiguous — make no edit and report why. If it fails that verification, stop: commit nothing, reset, restore, clean or discard nothing, and report the failure and the edits left in the tree. On a repair, `<its deferred reminder>` is not yours to do, and if that verification already passes, change only the record.

**Then continue — but do not re-run the item that gated.** Record it as `gated · option applied`, leave its row as it stands, and move to the next item; if the applied fix in fact closed the work, `/esq:sweep` closes the row on the evidence.

If the apply agent reported it could not apply or verify the change, record that against the item, never attempt it yourself, and walk on only over a clean tree.

**A relayed option is recorded against the item, never applied around it.** On `route: relay`: record the item as `gated · option relayed`, leave its backlog row exactly as it stands, print the command flush-left once in the report, and walk on to the next item.

**An unclassifiable pick is repaired on confirmation, never relayed as a command.** On `route: stop`, follow the repair procedure above for this item: an approved repair that routes `apply` is applied and recorded like a chosen spawnable option, and one that routes `relay` is recorded as relayed. A pause, or a failed repair, records the item as `gated · repair paused` with the chosen option quoted, leaves its backlog row exactly as it stands, and walks on only over a clean tree. **This run keeps no history:** it writes no brief, so a pause or an unapplied approval lives only in this report; only an applied repair survives, as its commit.

<!-- orch-shared:runs-long:start -->
**A subagent that runs long is not a gate.** You have no timeout and never invent one. Wait, and record the elapsed time. A wait you write yourself on a process or a resource (a suite, memory, a port) always carries a deadline, and never matches by `pgrep -f`, which finds its own command line and never ends.
<!-- orch-shared:runs-long:end -->

<!-- orch-shared:elapsed-span:start -->
Report measured elapsed time: use a field on the returning tool result, or one `date` reading before and one after the step, chained into shell calls already needed. The span ends when the result arrives. Ignore later kill notifications, agent-registration lifetime, uncited harness timing and durations in worker prose.
<!-- orch-shared:elapsed-span:end -->

A *user*-interrupted item agent is a failed item: relay and name it; never re-run it silently.

## The question round, after the walk

When the walk is over and you are back on the starting branch, and an item came back **to grill** or **rendered**: send one `PushNotification` (`"esq:advance — <n> thing(s) only you can settle: <item IDs>"`), then **one** `AskUserQuestion` call, at most four questions, in walk order: **one per roadmap entry with items to grill**, and one per rendered item. Items beyond four stay handed back, as on `Later`.

- **To grill:** **the items of one entry share one question and one grill** — they ride the same open decisions, and a grill per item would put the same questions to the user again. `question` names each item and the open points its worker named, verbatim; options `Grill <B-a>, <B-b>, … now (Recommended)` — consequence: a few questions, then one brief and its plan in this run — and `Later` — consequence: they stay handed back with their `/esq:grill` lines.
- **Rendered:** `question` names the item and the comparison page's URL or path; options are the worker's two directions, its lead first with `(Recommended)`, then `Later` — consequence: the brief keeps both directions and the pick stays a one-line edit.

A walk with neither skips this section. Without `AskUserQuestion`, print the same items as the hand-offs of the report and go on.

**Then act on each answer, in walk order:**

1. **A pick:** `SendMessage` the item's worker: `The user picked <direction>. Record it as /esq:ui's delegated run says, commit it, and report the commit.` Confirm the `brief: <slug> — direction <X>` commit. The brief now goes to the settlement plan.
2. **`Grill <B-a>, … now`:** that choice is the user's request for the grill, the mandate `/esq:grill` asks for. Invoke `/esq:grill` **once** via the `Skill` tool, **in this session**, with the first item's verbatim `/esq:grill` line, followed, when the entry has more, by ` — one brief that also settles <B-b>: <its open points> · <B-c>: …`, and follow it to its committed brief. You run it yourself, as you run the build stage's two: a grill is questions to the user, and a subagent has nobody to ask. Then confirm the tree is clean and you are on the starting branch. **When the grill's own `→ Next` names an `/esq:ui` render of its brief** (`--greenfield` for a product with no UI yet, or the existing screens it changes) and this run's one render is unspent, render it: one `esq:ui` subagent, `model: opus`, given step 4's message with that `/esq:ui` line, then its pick in **one** follow-up `AskUserQuestion` shaped as **Rendered** above, recorded as point 1 does. The settlement plan takes both briefs.
3. **`Later`, or a question left unanswered:** the item stays handed back, and its command goes in the report's zone 2.
4. **An item still to render in a grilled entry:** when the grill's brief names its `B-NNN`, the grill absorbed it — report it as `absorbed by <brief path>`, render nothing, and plan it with that brief. Otherwise the reason it waited is gone: when this run's one render is unspent, render it now with step 4's message to its worker (a worker that no longer answers → one `esq:ui` subagent, `model: opus`, given that message and the item's `/esq:ui` line), then put its pick in **one** follow-up `AskUserQuestion` shaped as **Rendered** above — the user is present, having just answered the grill — and record the pick as point 1 does. `Later` keeps the brief and its page handed back. A grill the user put off (`Later`) still holds the render back.

**One plan for what the round settled.** When it left one or more briefs settled — a grill brief, a ui brief with its direction — spawn one `esq:plan` subagent, as step 4b does, with `implement <B-a>, … from <brief path>, …` naming each brief. Return to the starting branch (step 5).

## Refresh the roadmap

**At most one refresh, after the walk and only on the starting branch**, when an item's status changed or a plan was written. Skip if nothing changed or the walk halted on another branch.

Run `esq roadmap refresh` (read-only) and branch on its answer — the CLI owns the facts, the rollups and the Shipped eviction, so a refresh with nothing to judge costs no agent:

- **`changed: false` and `judgments` empty** → nothing to write: report `○ roadmap unchanged`.
- **`changed: true` and `judgments` empty** → `esq roadmap refresh --write && git add docs/ROADMAP.md && git commit -m "<its subject>"`, chained in one call; report `✔ roadmap` with its `refreshed` and `evicted`.
- **`judgments` non-empty** → spawn one synchronous `general-purpose` agent, description `esq:roadmap`, `model: opus`:

  > Invoke the `/esq:roadmap` slash command via the `Skill` tool with no argument — show & refresh only, never reorder. Follow its procedure exactly. `esq roadmap refresh` returned these judgments: `<slug — kind[: plans]>, …`; settle only those entries, and for an `acceptance` judgment read only the named plans' evidence. This walk changed `<backlog IDs>` and wrote `<plan paths and branches>`. Report what you refreshed, evicted, settled or flagged in one line.

Relay the answer's `missing` and `contradictions` with their `/esq:roadmap` recovery command, `nowEmpty`, and, when `rederive.notice` is true, `Order derived against an older state — /esq:roadmap plan to re-derive.` A refusal (no horizon headings) is relayed with its line to fix. Never reorder, promote or re-derive the queue yourself.

## Build, review and land what this run planned, last

After the refresh, on the starting branch, take each plan **this run wrote** — step 4b's and the question round's — in walk order. A plan found in `inFlight` at preflight is not one: it stays a hand-off, since another session may own its branch. None → skip this section.

For each plan:

1. **Switch to its branch:** `git status --porcelain` empty → `git switch <its **Branch:**>`, and confirm it reads back. Anything else is the third halt.
2. **Build:** invoke `/esq:autopilot <plan-path>` via the `Skill` tool, in this session — this orchestrator, invoked by the user, delegates that run — and follow it to its report. Its gates are put to the user here, as its own procedure says.
3. **Read the artifact:** classify the phases from `grep -n -E '^#{1,3} ' <plan-path>` (autopilot's `shared:log-skeleton` reading). Any phase not `completed` → the plan stays at autopilot's own `→ Next`; skip step 4.
4. **Review:** invoke `/esq:converge <plan-path>` the same way, and follow it to its report. No `**Reviewed at:**` field in the plan header afterwards → the plan stays at converge's own `→ Next`; skip step 5.
5. **Land:** invoke `/esq:land <plan-path>` the same way, and follow it to its report: it re-checks every prerequisite itself, merges locally into the plan's `**Origin:**` or refuses with the command that clears it, and runs the rollout steps esq can run. A refusal, or a rollout step that is the user's, is that plan's entry in zone 2, with land's own command — except the one below.
   **Two land refusals are repaired once, never handed back** — fixing either asks nothing only the user knows, and the user gave this run the landing:
   - **A regression the unit added:** land's `→ Next` reads `/esq:work "<test> — red at landing of <slug>, green on its origin"`. The repair task is that quoted string.
   - **A merge land could not reconcile:** its merge verdict is `conflict`, `ask`, `markers` or `collision` (land's `→ Next` names `/esq:worktree merge`). The repair task is `"Bring <origin> into <branch> for <slug>: esq merge begin <origin> --into <branch>, scan, settle every ledger question and every conflicted file by both sides' intent (both items kept; one item's text merged, never one side dropped), a slug minted twice gets a new slug on this branch, seal, run the tests the conflicted files reach, and report the merge commit"`. Only a conflict between two product intents the plans do not settle is the agent's to report rather than settle.

   On the plan's branch, spawn one `esq:work plan:<slug>` agent (step 1's spawn rules) with step 1's task, the repair task in place of `<B-NNN>`; then run steps 4 and 5 again — the repair commit staled the review, so `/esq:converge` reads it before `/esq:land` re-checks. Once per plan: a repair that does not close it, a second land refusal, or a converge that stops short is that plan's zone-2 entry, said in the user's terms — what is blocked and the one decision or action that unblocks it — never a merge command or a verdict word for them to decode.
6. **Return to the starting branch** as the item loop's step 5 does, then take the next plan.

Never re-run a command on a plan whose run ended short — beyond that one repair —, never call `/esq:build` yourself, never push, and never build or land a plan this run did not write.

<!-- conclusion:start -->
**Conclude in three zones, then `→ Next`; nothing before or after them.**

1. **Headline:** `<glyph>  <command> — <your own counters> · <elapsed> · NEEDS YOU (<n>)`. `✔` nothing needs the user; `⚠` something does; `✖` you could not do the job. Omit `NEEDS YOU` when empty. Any open gate makes the headline `⚠`, and so does every item still handed back to a user command (`/esq:grill`, a direction to pick, `/esq:epic`): each one is a `NEEDS YOU` entry, never only a zone-3 line.
2. **What needs the user:** omit on `✔`. Number each ask, action first, with its exact runnable command. Product choices use the 🔴 option set; copy manual verifications verbatim with their starting state bracketed first. The user decides product, architecture and design, and is never the tester: a manual verification reaches this zone only when its result is device-native or needs access only the user holds. Do not ask for work this command can perform itself. Local state the repo does not track (a gitignored `.env` value, a stale process on a port, a cache, a local test database behind the branch's migrations) is not the user's to edit for you: when a diagnosis names it, change it yourself, re-run what it broke, and report the one-line undo; only a secret you would have to invent or data that is not disposable is theirs. A database the test suite itself writes to is disposable, so migrating, resetting or seeding it is yours even when a migration drops data; a local dev database holding the user's own records is migrated too, after a dump you take under `<git-dir>/esq/` whose restore command is the undo; only a remote database is not yours.
3. **What happened:** one factual row per result — glyph, label, value, evidence. `✔` happened; `○` deliberately did not; `✖` failed. Collapse empty categories and unremarkable no-ops; never print `None.`. Explicitly name unperformed work the reader would otherwise assume happened.

Last line: `→ Next` with the first executable ask verbatim, or `pick an option in <n>, then <resume command>`, or the command that follows. No preamble, closing observations or extra headings.
<!-- conclusion:end -->

## The report

Always produce this, even on an early halt:

```
⚠  advance — 3/3 entries · 4 items · 2 closed · 1 planned · 1 blocked · <measured elapsed> · NEEDS YOU (1)

  1  <the unresolved decision on B-153, relayed verbatim>

  [1/3] dev-only-bumps
    B-018  work → inline   ✔ a3f21c9, closed   (4m)
    B-020  work → inline   ✔ 8b40e11, closed   (3m)
  [2/3] alias-sweep
    B-155  work → plan     ✔ docs/plans/<plan>.md on esq/alias-sweep   (9m)
  [3/3] redis-queue
    B-153                 ⏸ Needs-decision — entry skipped

  ✔ roadmap    <what the refresh actually updated — CLI, or settled by esq:roadmap on its judgments>
  ✔ build      alias-sweep — 2/2 phases   (18m)
  ✔ review     alias-sweep — converged   (9m)
  ✔ land       alias-sweep → main, merge 4c1d2e7 — local, not pushed   (3m)

→ Next: <the one exact command the user should run>
```

Zone 2 carries a gate **only while it is still unresolved** — unanswered, unappliable, or raised with no `AskUserQuestion` available. Never reprint an answered gate's options.

Add one `○ worker model  asked opus · session on <model>` line only when this session is not on Opus. There is never a `✔` or `✖` form of it.

Zone 3 has one line per item — route, outcome, elapsed — and a failing item may carry an indented `Evidence:` (≤10 lines, omitted when the outcome line says it), the only place raw subagent output appears. Name a hand-off by what it waits for, never by the verdict alone: `B-641  work → grill   ⏸ your answers needed (grill not run)`, `B-029  work → ui      ✔ rendered, ⏸ your pick`, `B-029  work → ui      ○ not rendered — B-641's grill may settle it`, `B-029  work → ui      ✔ absorbed by <brief path>`, `B-641  work → grill   ✔ grilled, brief <path>` (each item a shared grill settled names the same brief).

**Zone 2 is the one list of what is left to the user, and `→ Next` is its item 1, verbatim.** Never print a `→ Next` that zone 2 does not lead with: two answers to "what now" is the defect this rule exists for. Every hand-off below is a numbered zone-2 entry with its exact command, and they are ordered value first — what ships the most, soonest — first match ranking highest:
1. Halted on a dirty tree → `git status`, naming the item that left it and that nothing after it ran.
2. A decision block still unresolved → `"Run option <A|B|…>'s `do:` above, then: /esq:advance <target>"` on a scoped run (always carry the target through), and the same line without the target on a bare one. Name no option as chosen.
3. A plan this run wrote whose build, review or landing stopped short → `git switch <its branch>` when that run's command needs it, then that run's own `→ Next` (a land refusal names what clears it).
4. A rollout step `/esq:land` left to the user → its line, verbatim.
5. A plan found already planned, or written but never built because the walk halted → `git switch <its branch>`, then `/esq:autopilot <plan path>` (`/esq:build <plan path>` when one phase remains).
6. An item still needing a pick, a grill or a render → `pick <direction> on <page> and record it in <brief>`, `/esq:grill B-N: <the named ambiguity>`, or `/esq:ui B-N` when it was not rendered.
7. An entry blocked on a `Needs-decision` item → `/esq:backlog` to answer it.
8. An item paused on an unclassifiable pick, or whose repair failed → `paused by your choice — nothing to run now (resume later: /esq:work <B-NNN>)`, naming a failed repair first, never the quoted original.

Zone 2 empty: scoped run → `/esq:advance` to walk the rest of `Now` — never report the horizon as clear; bare run, everything in `Now` closed → `/esq:roadmap` to see what promoted into it.

Send a `PushNotification`: `"esq:advance — <C> closed, <P> planned, <L> landed, <H> handed back. <halted: reason | horizon clear>."` The question round's notification does not replace it.

<!-- orch-shared:notify-ask:start -->
**Notify before you ask, too:** send `"esq:<this command> — <what gated> needs one decision: <the decision line>"` through `PushNotification` *before* the `AskUserQuestion` call, not after it.
<!-- orch-shared:notify-ask:end -->

## Constraints

- **Orchestrate only.** You write no code and no files by hand — including `docs/BACKLOG.md` and `docs/ROADMAP.md`, which you read but never edit — and your one commit is the CLI-written roadmap refresh. Every mutation comes from a subagent following `/esq:work`, `/esq:ui`, `/esq:plan` or `/esq:roadmap`, from the one judgment-free refresh you write and commit yourself (`esq roadmap refresh --write` and its `roadmap: refresh state` commit), or from a command you run in this session: `/esq:grill` on a grill the user accepted, `/esq:autopilot`, `/esq:converge` and `/esq:land` in the build stage, plus one `esq:work` agent repairing a regression or a merge land refused. Your git actions of your own are switching to a plan's branch for the build stage and returning to the starting branch — never forced, never over a dirty tree.
- **Never fix, patch, or work around** what an item agent escalated — except an option the *user* chose, applied verbatim by a subagent.
- **Build and land only what this run planned**, through `/esq:autopilot`, `/esq:converge` then `/esq:land` in this session — never `/esq:build`, never a push, never a plan found in flight. **Never split** (`/esq:epic`), **never grill unasked** — a grill runs only on the user's `Grill <B-a>, … now`, once per entry — and **never pick a direction**: the render is yours, the pick theirs.
- **The roadmap's `Now` order is the input**, never re-derived, re-sorted or skipped ahead; nothing outside `Now` is targetable but one backlog item named by its ID.
- **One subagent per item and at most one plan subagent per entry, strictly sequential**, never concurrent; at most one `/esq:ui` render per run, inside its item's subagent (or one `esq:ui` subagent when that worker no longer answers), never ahead of a grill pending in its entry; plus one apply agent per decision whose approved action routes `apply`, one question round with at most one grill per entry, one plan subagent for what it settled, one refresh, then one autopilot, one converge and one land run per plan this run wrote, under the bounds they announce, plus at most one repair per plan land refused on a regression or an unreconciled merge (one `esq:work` agent, then converge and land once more). State that bound up front.
- **Never retry a failed item** — a failure is a finding, not a flake.
- **A gate is resolved once by the user's pick, applied verbatim, and the gated item is not re-run.** Never answer one on the user's behalf, and never pick an option from an `AskUserQuestion` a subagent raised. Relaying the item agent's leaning is not answering; forming your own, or acting on a prompt nobody answered, is.
- **A decision is relayed as an option set, never as a question, and a diagnosis as a diagnosis** — every option, diagnosis and action from the item agent, never from you.
- **Report the bill** — items, commits, elapsed — per item and again at the end, even on an early halt; a failed item is reported first.
