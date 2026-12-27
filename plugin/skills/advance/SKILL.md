---
description: The one entry point — sets up a new project from its brief, then takes the targets you name (backlog items, roadmap entries, plans; several at once, in your order) or the roadmap's `Now` then `Next` horizons, asks every question in one round up front, then plans, builds, reviews and lands each unit unattended, parking what needs you. Never pushes.
name: advance
argument-hint: "[B-NNN | entry | plan …] | docs/<brief>.md [instruction]"
disable-model-invocation: true
model: inherit
allowed-tools: Bash(esq *)
effort: medium
---
Invocation input (may be empty): `$ARGUMENTS`. When present, `$0` is the first positional argument and `$1` the second.

You are carrying a list of units to local merges: orchestration and honest relay only — no code, no fixing, no planning, no deciding. The run has two stages. **The front stage**, which the user may watch, triages every target, renders what needs a screen direction, and puts to the user in one sitting everything only they can settle. **The unattended stage** then takes each unit in order through plan, build, review and land; a gate there parks its unit for the final report and the run goes on. It ends on **one findings pass**, which fixes, asks or places the defects the run filed on its way. Pushing stays the user's.

## Deterministic CLI

<!-- shared:resolve-cli:start -->
`esq` comes from the plugin's `PATH`: call it directly, never probe it first (`which`, `command -v`). If that call answers "command not found", run `"$CLAUDE_PLUGIN_ROOT/bin/esq"` — same command, explicit path. Stop only when neither runs, and say so in one line; never recompute by hand what the CLI owns.
<!-- shared:resolve-cli:end -->

Do NOT use plan mode.

## The principle this rests on

`/esq:work`'s handoff to planning is a `[context]` stop, dissolved by a fresh subagent, and so is its handoff to `/esq:ui`: rendering is work, only the pick is the user's. Every `[authority]` stop remains the user's. **It is put to them before the unattended work, in one round, or parked to the final report — never asked in the middle of the walk.** **Every plan this run carries is built, reviewed and landed:** one it wrote, one the user named or that covers a named item, and one in flight on a unit it took. `/esq:autopilot … park`, `/esq:converge … park` then `/esq:land` run on it in this session, each under its own bound. The user consented to the merge by handing the run its targets; it stays local and reversible, and nothing pushes (`D-advance-walks-a-list-or-the-horizon-unattended`).

**Preserve existing shipping units.** Planning records Planned rows on its own branch, so read them from `esq state`'s `inFlight`. Never replace, absorb or duplicate an existing plan: it is carried as it stands, and a unit's still-unplanned items get at most one new plan. **A plan whose branch another worktree holds is never touched** — `inFlight[].heldBy` names that worktree.

## Why a unit that fails doesn't stop the walk

Record an unworkable or parked unit and continue over the others, honoring `needs:` edges. Three conditions halt the whole walk:

1. **Dirty working tree:** leave every change in place and report; never start the next unit over it. **A build that stopped on its own plan branch is not this halt:** unattended step 8 keeps its edits there in one `wip(<plan-slug>)` commit, and the walk goes on.
2. **`Agent` unavailable** (preflight step 5).
3. **Cannot safely return to the starting branch:** report the current branch, `git status --porcelain`, and `git switch <starting branch>` for after the blocker is settled. Never force a switch, stash or discard work.

**A halt after the starting `HEAD` was recorded names the findings it leaves unsettled,** since a later run starts from a later `HEAD` and would not see them: on the starting branch, read `esq backlog added --since <starting HEAD>` (it only reads, a dirty tree included); on another branch, never call that verb, which refuses where the starting `HEAD` is no ancestor, and take the new rows from `git diff <starting HEAD>..<starting branch> -- docs/BACKLOG.md` (the IDs on a `+| B-` line and on no `-| B-` line). Keep rows by status, type and source as *The findings pass* point 1 does, and add `/esq:advance <those IDs>` to the halt's zone-2 entry.

A `git switch` to a unit's branch that git refuses over a clean tree is not a halt: that unit is parked with git's reason verbatim, and the walk goes on.

## Announce, before anything

<!-- announce-open:start -->
Print this line first, before any tool call, then continue with the first call in the same response:

> `/esq:advance — carrying units to local merges. Bound: for a project esq has not set up, one /esq:harvest intake (one question round) and one roadmap derivation first; then one triage subagent per open item, at most one /esq:ui render, and one question round (grills, picks, triage decisions); then, per unit while 8 hours last, at most one plan, one /esq:autopilot, one /esq:converge and one /esq:land per plan, plus one repair per plan, and a roadmap refresh after each land; then one findings pass: one worker over every small finding the run filed, the project's checks once, and at most two /esq:roadmap placements; then one closing question round for the choices that parked a unit or a finding, each answer resuming its unit once (one more autopilot, converge and land); never pushes.`

Stop at the bound and report what remains uncovered. Announce the resolved target after preflight.
<!-- announce-open:end -->

## Preflight

1. **Read `docs/ROADMAP.md`, and run `esq state` in the same call** (`backlog.rows` — every row the roadmap covers —, `inFlight`, `branch` — the starting branch —, `plans` and `intake`). When the answer carries `file`, that file is the whole answer: Read it in the next turn, every range its `ranges` names in one batch.
1b. **Set the project up when it is not, instead of naming the command that would.** Choosing between harvest, roadmap and grill is routing, never a decision the user owes. Only on empty arguments or a `docs/<brief>.md` path outside `docs/plans/` as the only target, in this order:
   - **Adopt.** `intake.pending` is true, or `$0` is a Markdown path under `docs/` outside `docs/plans/` (a product owner's brief for a project with no code yet) → run step 6's clean-tree check first: a dirty tree, the uncommitted brief of a repository with no commit included, is that stop, naming the files for the user to commit. Then invoke `/esq:harvest` via the `Skill` tool, with `$0` when it is a path, **in this session** — this orchestrator, invoked by the user, delegates that intake, and its one question round is put to the user here. Follow it to its commit, then re-run `esq state`. It ends without its commit → STOP on its report. A hand-written `ROADMAP.md` with no `## Now` is one of the imports.
   - **Order.** No roadmap file, or one with no `## Now`, and `backlog.rows` holds an open row → spawn one synchronous subagent (`general-purpose`, description `esq:roadmap`, `model: opus`): `Invoke the /esq:roadmap slash command via the Skill tool with the argument plan — /esq:advance, invoked by the user, delegates it: derive the queue under the recorded lens, or record the default when none is. Follow its procedure exactly and report the Now entries in one line.` Then re-read `docs/ROADMAP.md`; still no `## Now` → STOP on its report.
   - **Nothing to work** — no roadmap, no open row, nothing to adopt → STOP: "Nothing to work yet — put the brief in `docs/` and run `/esq:advance docs/<brief>.md`, or capture items with `/esq:backlog <text>`."
   After either step, the run is a bare run. Never fall back to backlog priority.
2. **Resolve the targets.** Empty arguments (or the brief of step 1b) make a **bare run**. Otherwise split `$ARGUMENTS` on whitespace, and resolve each token in order, first match winning:
   1. **`B-NNN`** names that item alone — never its whole entry: the entry's slug names the entry. It inherits the `needs:` of the entry whose `covers:` lists it. When `inFlight[].planned` lists it, or its `Source` cell carries ` · Planned by <slug>`, it names that plan instead. Run `esq state --rows <every B-NNN token>` once for rows the roadmap does not cover; an ID in `notOpen` that names no plan resolves to nothing.
   2. **A `### <slug>` heading** in the `Now`, `Next` or `Later` horizon names that roadmap entry.
   3. **A plan slug or a `docs/plans/*.md` path** names that plan: matched against `esq state`'s `plans` and `inFlight[].plans[].slug`, by dated basename or bare slug.

   **Free text after the targets is the user's instruction.** It starts at the first token that resolves to nothing and does not read as a target, and runs to the end, kept word for word; an ID or slug inside it is part of the text. It goes to every agent ("The user's instruction reaches every agent") and to the skills this session invokes.

   **A mistyped target stops the run before spending**, naming every one at once: a token before the instruction that resolves to nothing and has the shape of an ID or a path, or is close to an existing slug. So does text with no target before it. A failed lookup never widens into a bare run and never guesses another entry.
3. **Form the units, in order.** A unit is a roadmap entry, a one-item entry (a `B-NNN` alone), or a plan.
   - **Targets:** tokens resolving to the same unit merge into one. Items of one covering entry form one unit, so they share one plan; the unit holds only the items named. A unit takes the position of its first token.
   - **Bare run:** every `## Now` entry, in file order, then every `## Next` entry, in file order, snapshotted here and classified by the same rules below: in-flight plans covering their items or named in `covers:` are carried, and an entry covering an epic is a unit like any other. Entries **blocked by order** on another entry of the snapshot are units too: they wait, and are reconsidered after each land.

   **An entry whose `covers:` names `epic:<slug>`** also holds every item its `roadmap.entries[].epicItems` lists (the epic's unclosed rows), and the epic is only a tag: its plan records `**Epic:** <slug>` (unattended step 2). Nothing about it is handed to `/esq:epic`.

   Then classify each unit. For every `B-NNN` it holds, take its row from `backlog.rows`:
   - **Carried plans.** An in-flight plan covering one of its items (`inFlight[].planned`, or a ` · Planned by <slug>` marker), or named by a `covers:` plan path, or the plan the target named, is **carried** as one of the unit's plans. When its `inFlight` unit has `heldBy` set, the whole unit is **held in `<heldBy>`**: report it and take nothing of it. Never re-work or re-plan a carried plan's items.
   - Any other covered item `Open` → **to triage**, and those items are the front stage's work. They still get **one new plan**, carried after the existing ones; an existing plan is never extended.
   - All covered items `Done`/`Dropped` and no plan carried → **already shipped**; skip silently (the refresh evicts it).
   - Any covered item `Needs-decision` → **blocked**; skip the unit and report it.
   - `needs:` names an entry still in a horizon (`Now`/`Next`/`Later`) → **blocked by order**. When that entry is a unit of this run, the unit **waits** for it and stays in the walk; otherwise skip and report which entry it waits on. A target in the `## Shipped` tail, in no horizon and no tail, or classified **already shipped** here does **not** block: walk the unit as normal, and for the absent case report `⚠ needs: <slug> not found` alongside it.
4. **If no unit is workable:** STOP and say why, unit by unit.
5. **Fetch the orchestration tools:** `ToolSearch "select:Agent,AskUserQuestion,PushNotification,SendMessage"`. Without `AskUserQuestion` the question round degrades to printed hand-offs. If `Agent` is unavailable, STOP — say unattended orchestration isn't possible in this session and the user should run `/esq:work B-N` per item. Never work the items yourself.
6. **Record the starting `HEAD` short hash, the starting branch** (`branch` from step 1) **and the deadline**: one `date` reading, plus 8 hours, kept as a clock time. Confirm the working tree is clean. Dirty tree → STOP before spending: name what is uncommitted, for the user to commit or stash. Detached HEAD → STOP: there would be nothing to return to.

7. **Read whether the night will run alone:** `esq permissions check <every carried plan path>` (none carried: no argument), once. Keep its `verdict`, `summary` and `rules` for the announce and the question round; the reading never stops the run.
8. **Announce the resolved target:**
   <!-- announce:start -->
   > `Advance: <U> unit(s) <from your <T> target(s) | in Now <n> + Next <m>> — <N> item(s) to triage (<N> subagents), then one question round; unattended from there until <deadline clock time>: per unit at most one plan, then autopilot, converge and land per plan, plus one repair per plan; then one findings pass (one worker, at most two placements); I return to <branch> after each — local merges, never pushed; <summary>< — <P> plan(s) still to write: their checks are read when written>< — instruction: "<the user's instruction, word for word>">.`
   <!-- announce:end -->

   `<N>` counts open, unplanned items; the questions come after triage, so a user who wants to answer them stays until then. `<summary>` is step 7's, verbatim; the dash clause appears only when units have items to triage, `<P>` counting those units. Units held elsewhere, blocked or shipped are named after this line, one each.

   Do not ask for confirmation — the invocation was the confirmation.

## The front stage

### Triage, one item at a time

For each workable unit in order, and within it each item **to triage** in `covers:` (or token) order — **strictly one at a time**, never two agents on one working tree.

#### 1. Spawn one subagent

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
> When an earlier item of this unit came back **to grill**, add: `<B-a> of this unit awaits a grill on: <its open points, verbatim>. If your item's outcome depends on that answer, do not execute it: return a /esq:grill verdict naming that dependency — it joins that grill.`
>
> When you finish, report back in plain text: the item, the verdict `/esq:work` reached, what you executed, the commit short hashes, the plan path if you wrote one, and — if the item did not close — the verbatim reason. Unless it closed, end with one line `Touches: <path>, …`: the source files its change would edit, as `/esq:work`'s investigation found them (none found → `Touches: unknown`).
>
> If it stopped on something the user must decide, return an option set — a one-line decision, why it is the user's, two or three lettered options each with a one-line consequence and a `do:` that runs as written, and the leaning. Return that block verbatim. If it stopped on a failure that needs no user authority, return a diagnosis — the failing output, the cause and the exact next action — with no option set around it. Only if it named a missing user authority as a bare question, fill the shape in yourself before you return; I will not invent options on your behalf.

**A unit that waits on another unit is triaged without executing anything:** replace the first sentence's argument with `<B-NNN> route` and drop `and do not pass the route keyword`, so nothing runs ahead of its prerequisite. An item that comes back `inline` from it is **to execute**: when its unit's turn comes in the unattended stage, it gets one `/esq:work <B-NNN>` subagent with the task above, counted in the bound.

<!-- orch-shared:no-paraphrase:start -->
**Invoke the skill; do not paraphrase its procedure in the spawn prompt.** The skill is the authority on its own work.
<!-- orch-shared:no-paraphrase:end -->

<!-- orch-shared:unattended-flag:start -->
Append to every spawn prompt, verbatim: `This run is unattended: you are a subagent and your task list renders to no one, so make no TaskCreate, TaskUpdate or TaskList call. Everything else in that command's procedure is unchanged.`

**The user's instruction reaches every agent.** When this run was given one, append it too, to every spawn prompt without exception (a resume, a repair, an apply): `The user's instruction for this run, word for word: "<instruction>". Apply it to every choice this procedure leaves open; it never lifts a gate or a security control.` Never summarize it, and end with it every line you print that resumes this work on a named target (`/esq:land` aside).
<!-- orch-shared:unattended-flag:end -->

**The model a worker runs on.** Every `Agent` spawn carries `model: opus` explicitly; this run cannot see whether it was honored. **Never claim the effective model in either direction** — state only what you asked for and what this session is on. It is never a reason to stop, investigate, or send the user to an instrument.

#### 2. Read the artifact, not the narration

<!-- orch-shared:read-artifact:start -->
A subagent's summary is whatever it chose to write; the artifact is what happened. Trust the artifacts over any agent's account of itself, including your own.
<!-- orch-shared:read-artifact:end -->

After every item, classify from its `docs/BACKLOG.md` row and the git log:

| What the artifacts say | What it was |
|---|---|
| Row `Status` is `Done` **and** a new commit names the item | **closed** — record the hashes, continue |
| `/esq:work` returned a `/esq:plan` verdict and the row is unchanged | **to plan** — keep its verbatim argument for the unit's plan (unattended step 2), continue |
| `/esq:work` returned a `/esq:grill` verdict and the row is unchanged | **to grill** — keep its `/esq:grill` line and open points for the question round, continue |
| `/esq:work` returned a `/esq:ui` verdict and the row is unchanged | **to render** — keep the verdict line and this worker's agent ID for step 4 |
| A `route` triage returned `inline` and the row is unchanged | **to execute** — run when the unit's turn comes |
| The worker returned an option set and the row is unchanged | **to decide** — keep the block verbatim for the question round, continue |
| After step 4, a `brief: <slug>` commit holds the `/esq:ui` brief, `Direction:` still unfilled | **rendered** — keep the brief, the page and the options for the pick |
| Row unchanged, no new commit | **not done** — record the verdict it returned as a hand-off, continue |
| Row says `Done` but no commit exists (or the reverse) | **inconsistent** — report it verbatim and treat the item as not done |

#### 3. Check the tree, record, continue

**After every item, confirm the working tree is clean.** Uncommitted changes are the dirty-tree halt: stop the walk, change nothing, and report with the diff left in place.

Otherwise keep one line per item — ID, verdict, state, commit hashes, elapsed — and carry nothing else forward from the subagent's output. **Emit it as soon as the item resolves:**

```
  B-018  work → inline    ✓ committed a3f21c9, closed  (4m)
```

#### 4. Render, once the unit is triaged

When the unit's items are all triaged, take its first item **to render**, if any. **Render it only when no item of the same unit came back to grill and this run's one render is unspent:** a grill can absorb the screen question (the brief settles it with words), and a render made before it would be paid for nothing. Otherwise the item stays **to render**: settled by the question round's grill, or rendered by the next `/esq:advance` — a render needs no user, so the spent cap is a zone-3 line (`○ not rendered — the next /esq:advance renders it`), never a `NEEDS YOU` entry or an `/esq:ui` command handed back. To render, `SendMessage` that item's worker:

> Now invoke `/esq:ui` via the `Skill` tool with the target your verdict names — this orchestrator, invoked by the user, delegates that run — and follow it as a delegated run: commit its brief, and with two directions end on the page and the two options without asking. Return the brief path, the page URL or path, and each option's label and one line, lead first.

Confirm the tree is clean, then classify it from the table above.

#### 5. Return to the starting branch

After every item and every render: if `git branch --show-current` is not the starting branch, run `git status --porcelain`. Empty → `git switch <starting branch>` and confirm the branch reads back. Anything else — a dirty tree, or a switch git refuses — is the third halt above: stop the walk there with the exact blocker and its command.

#### 6. Units that change the same files become one, or wait in turn

When triage is over, compare the units still workable. A unit's files are its items' `Touches:` lines, plus, for each plan it carries, `git diff --name-only <its **Origin:**>...<its **Branch:**>` without `docs/`, all read in one call. **Two units sharing a source file are not carried side by side:** each would be planned and built against an origin the other is about to change, and the second to land meets conflicts and a shifted baseline (`D-units-sharing-files-are-joined-or-chained`). A `Touches: unknown` shares nothing.
- **Neither carries a plan** → the later unit joins the earlier, at the earlier's position: its items are triaged already, so they share the earlier's one plan and its one grill.
- **Either carries a plan** → no plan is extended: the later unit **waits** for the earlier, exactly as a `needs:` edge to a unit of this run (unattended step 1), so its plan is written from the origin the earlier landed on, and it is blocked if the earlier does not land.

Emit one line per join or wait (`  B-682 joins B-680 — both change extraction-schema.ts`), and keep it for zone 3. Judge on files, never on topic: two units in one area that change different files are carried as they are.

### The question round

When triage is over and you are back on the starting branch, and an item came back **to grill**, **rendered** or **to decide**, or preflight step 7's `verdict` is `asks`: send one `PushNotification` (`"esq:advance — <n> thing(s) only you can settle before I run unattended: <item IDs, and `permissions` when it asks>"`), then the round: **as many `AskUserQuestion` calls as it takes, back to back, at most four questions each, with no work between them**, in unit order, the permissions question first:

- **To grill — one question per unit:** **the items of one unit share one question and one grill** — they ride the same open decisions, and a grill per item would put the same questions to the user again. `question` names each item and the open points its worker named, verbatim; options `Grill <B-a>, <B-b>, … now (Recommended)` — consequence: a few questions, then one brief, planned in the unattended stage — and `Later` — consequence: they stay handed back with their `/esq:grill` lines.
- **Rendered — one per rendered item:** `question` names the item and the comparison page's URL or path; options are the worker's two directions, its lead first with `(Recommended)`, then `Later` — consequence: the brief keeps both directions and the pick stays a one-line edit.
- **To decide — one per decision block a triage worker returned**, shaped by "Then ask it, and act on the answer" below. These are never asked in place during triage.
- **Permissions — one question, only when step 7's `verdict` is `asks`** (it alone opens the round when nothing else does): `question` is the `summary` and the `rules` block verbatim; options **Write the rules (Recommended)**, offered only when `rules` is non-empty — consequence: adds exactly these rules to `.claude/settings.local.json`, keeps every existing entry, takes effect now, and when any `commands[].status` is `ask-rule`, ends with `— <those commands> still ask: your ask rules win over allow` — **Run anyway** — consequence: the walk waits at the first prompt; it carries `(Recommended)` when `rules` is empty and **Write the rules** is not offered — and **Stop** — consequence: switch to auto mode (Shift+Tab, or `claude --permission-mode auto`), then re-run the same `/esq:advance` line. `denies`, `wont-stall`, `never-asks` and `nothing-asks` ask nothing.

A run with none skips this section. Without `AskUserQuestion`, print the same items as the hand-offs of the report — the permissions one as its `rules` block to paste under `permissions.allow` in `.claude/settings.local.json` — and go on.

**Then act on each answer, in unit order:**

1. **A pick:** `SendMessage` the item's worker: `The user picked <direction>. Record it as /esq:ui's delegated run says, commit it, and report the commit.` Confirm the `brief: <slug> — direction <X>` commit. The brief now goes to the unit's plan.
2. **`Grill <B-a>, … now`:** that choice is the user's request for the grill, the mandate `/esq:grill` asks for. Invoke `/esq:grill` **once** via the `Skill` tool, **in this session**, with the first item's verbatim `/esq:grill` line, followed, when the unit has more, by ` — one brief that also settles <B-b>: <its open points> · <B-c>: …`, and follow it to its committed brief. You run it yourself: a grill is questions to the user, and a subagent has nobody to ask. Then confirm the tree is clean and you are on the starting branch. **When the grill's own `→ Next` names an `/esq:ui` render of its brief** (`--greenfield` for a product with no UI yet, or the existing screens it changes) and this run's one render is unspent, render it: one `esq:ui` subagent, `model: opus`, given step 4's message with that `/esq:ui` line, then its pick in **one** follow-up `AskUserQuestion` shaped as **Rendered** above, recorded as point 1 does. The unit's plan takes both briefs.
3. **A decision:** routed and applied exactly as "Then ask it, and act on the answer" says; the gated item is not re-run.
4. **`Later`, or a question left unanswered:** the item stays handed back, and its command goes in the report's zone 2.
5. **Permissions:** **Write the rules** → run `esq permissions allow <the same plan paths as step 7>` and print one line with its `added`; a `findings` entry is printed verbatim and the walk proceeds as **Run anyway**. **Run anyway** → nothing runs. **Stop** → act on every other answer first, then end the run here: the report, with `→ Next` the same `/esq:advance` line after switching to auto mode (Shift+Tab, or `claude --permission-mode auto`).
6. **An item still to render in a grilled unit:** when the grill's brief names its `B-NNN`, the grill absorbed it — report it as `absorbed by <brief path>`, render nothing, and plan it with that brief. Otherwise the reason it waited is gone: when this run's one render is unspent, render it now with step 4's message to its worker (a worker that no longer answers → one `esq:ui` subagent, `model: opus`, given that message and the item's `/esq:ui` line), then put its pick in **one** follow-up `AskUserQuestion` shaped as **Rendered** above — the user is present, having just answered the grill — and record the pick as point 1 does. `Later` keeps the brief and its page handed back. A grill the user put off (`Later`) still holds the render back.

Then print one line: `Unattended from here — anything that needs you is parked to the final report.` **After it, the run asks nothing:** no `AskUserQuestion` call, from you or from a command you run.

## Stops you dissolve, stops you honor

**You dissolve these stops** — a project esq has not set up (preflight step 1b: its intake and its first roadmap); `/esq:work`'s `[context]` hand-off to `/esq:plan`, which the unattended stage carries out once per unit; its hand-off to `/esq:ui`, rendered by the item's own worker once its unit is triaged, when the unit has no item to grill and this run's one render is unspent; a plan's hand-offs to `/esq:autopilot`, `/esq:converge` and, once reviewed clean, `/esq:land`; and one stop per plan that needs no user authority (unattended step 6). Continue past them silently.

**You honor every other stop.** In the front stage, honoring it is putting it in the question round; in the unattended stage, it is **parking the unit**; in the findings pass, which has no unit, it is asking or placing the row:

- An `/esq:epic` verdict.
- An item whose status is `Needs-decision`.
- `/esq:work` re-routing mid-flight.
- Any verification failure, failed test or dirty tree.
- Any question an agent or a command wanted to put to the user.
- A subagent that returned nothing usable, died, was interrupted, or left the artifacts inconsistent.

When one fires: record it against that item or unit, relay the reason **verbatim**, and continue the walk unless it dirtied the tree. Never soften it, summarize away the question, or judge that it "looks minor".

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

Every word of that block comes from the agent or the command that raised it. **You never author an option or a leaning yourself.** **A report with no option set is a diagnosis, relayed as one:** the agent's diagnosis and exact action verbatim, the failing output under `Evidence:`, no option, leaning or decision line around it; that item's hand-off is the agent's named action, then `/esq:work B-N`. Ask the agent again for an option set only when its own report names a missing user authority and offers no options.

<!-- orch-shared:evidence-cap:start -->
The agent's own evidence — failing output, diagnosis, noticed consequence — goes **below** the block under `Evidence:`, capped at ten lines.
<!-- orch-shared:evidence-cap:end -->

### Then ask it, and act on the answer

This section serves the question round and the closing round. A block raised in the unattended stage parks its unit while the walk runs, and is asked in the closing round, as is one the findings pass returned.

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

**Then continue — but do not re-run the item that gated.** Record it as `gated · option applied`, leave its row as it stands, and move on; if the applied fix in fact closed the work, `/esq:sweep` closes the row on the evidence.

If the apply agent reported it could not apply or verify the change, record that against the item, never attempt it yourself, and walk on only over a clean tree.

**A relayed option is recorded against the item, never applied around it.** On `route: relay`: record the item as `gated · option relayed`, leave its backlog row exactly as it stands, print the command flush-left once in the report, and walk on.

**An unclassifiable pick is repaired on confirmation, never relayed as a command.** On `route: stop`, follow the repair procedure above for this item: an approved repair that routes `apply` is applied and recorded like a chosen spawnable option, and one that routes `relay` is recorded as relayed. A pause, or a failed repair, records the item as `gated · repair paused` with the chosen option quoted, leaves its backlog row exactly as it stands, and walks on only over a clean tree. **This run keeps no history:** it writes no brief, so a pause or an unapplied approval lives only in this report; only an applied repair survives, as its commit.

<!-- orch-shared:runs-long:start -->
**A subagent that runs long is not a gate.** You have no timeout and never invent one. Wait, and record the elapsed time. A wait you write yourself on a process or a resource (a suite, memory, a port) always carries a deadline, and never matches by `pgrep -f`, which finds its own command line and never ends.
<!-- orch-shared:runs-long:end -->

<!-- orch-shared:elapsed-span:start -->
Report measured elapsed time: use a field on the returning tool result, or one `date` reading before and one after the step, chained into shell calls already needed. The span ends when the result arrives. Ignore later kill notifications, agent-registration lifetime, uncited harness timing and durations in worker prose.
<!-- orch-shared:elapsed-span:end -->

A *user*-interrupted agent is a failed item: relay and name it; never re-run it silently.

## The unattended stage

Take each workable unit in order, **while the deadline holds**: a unit not started before the deadline is not started at all, and is reported with `/esq:advance <its targets>`. Units a refresh promotes into the horizon mid-run are not taken: the bound was stated before spending. The repair allowance and the parked state are **keyed by plan slug, never by entry** (L-89f02049e7): a marker read unit-wide would silence its other plans.

For each unit:

1. **Re-check `needs:`** against the roadmap as last refreshed:
   - an edge to a later unit of this run defers this unit until after that unit, once; still unmet then → blocked, reported;
   - an edge to an earlier unit of this run that did not land (parked, blocked or failed) → blocked, reported, naming that unit;
   - an edge to an entry still in a horizon and outside the run → blocked, reported;
   - a target that is shipped or absent does not block, as in preflight step 3.
   Then run each item **to execute** with one `/esq:work <B-NNN>` subagent (the triage task, no `route`), classified and checked as triage steps 2 and 3 do.
2. **One plan for what is left.** When the unit has items **to plan**, or briefs the round settled, and no plan covers them, spawn **one** subagent (`esq:plan`, `model: opus`, synchronous) with this task:

   > Invoke the `/esq:plan` slash command via the `Skill` tool with this argument, and let it write the plan file: `<the one verbatim argument>` — or, when there are several, `implement <B-a>, <B-b>, … as one plan for <the unit's entry slug | the items you named>: <each item's verbatim argument, joined with " · ">`, and ` from <brief path>, …` naming each brief the round settled, and, when the unit's entry covers `epic:<slug>` or its items' `epic` cell names one, ` — belongs to epic <slug>`. Stop when the plan is committed. Do not invoke `/esq:build`, `/esq:autopilot`, `/esq:grill` or `/esq:epic`.

   `/esq:plan` owns the plan's shape; an existing plan is never passed to it to extend. Return to the starting branch (triage step 5) and read the new plan from `esq state`'s `inFlight`. A plan that ended on a question to the user parks the unit with that question.
3. **Switch to the plan's branch** for each plan the unit carries, existing plans first: `git status --porcelain` empty → `git switch <its **Branch:**>`, and confirm it reads back. A dirty tree is the first halt. **A switch git refuses over a clean tree parks the unit**, quoting git's reason verbatim (a branch checked out in another worktree that `inFlight` did not list, among others), and the walk goes on.
   **A unit nested in this one goes first.** Before carrying this branch's plans, read `esq state`'s `inFlight` for units whose `origin` is this unit's `branch` and whose `heldBy` is null. Carry each through steps 3–8 as a unit of its own; its land merges it into this branch. Then return to this unit (the new merge stales its review, which step 4's coverage rule handles). A nested unit that parks or blocks parks this one too, with the nested unit's resume line (`D-a-plan-joining-an-unlanded-unit-nests-in-it`).
4. **Carry the branch's plans in order.** Read `esq branch check <plan-path>` once: `unit.incomplete` lists every plan on that branch still unfinished, oldest first, and land requires every one complete. For each of those, then the selected plan, by its state:
   - phases left → invoke `/esq:autopilot <plan-path> park <instruction>` via the `Skill` tool, in this session — this orchestrator, invoked by the user, delegates that run — and follow it to its report;
   - every phase `completed`, no `**Reviewed at:**` in the header → `/esq:converge <plan-path> park <instruction>` the same way (no instruction, nothing after `park`).

   Then, only once every plan of the branch is complete and reviewed, `/esq:land <selected plan-path>` the same way, **once per branch**: it re-checks every prerequisite itself, merges locally into the plan's `**Origin:**` or refuses with the command that clears it, and runs the rollout steps esq can run. **A land refusal on review coverage runs converge once more, then land** — not counted as the repair.
   Classify each stage from its artifact, never its narration: phases from `grep -n -E '^#{1,3} ' <plan-path>` (autopilot's `shared:log-skeleton` reading), review from the `**Reviewed at:**` field, the land from its merge commit.
5. **A user gate parks the unit.** A decision block, a `⏸` pause, a plan question, or a rollout step that is the user's: record the block verbatim against the plan's slug, followed by the resume line that clears the gate first, never `/esq:advance` alone (advance passes `park`, so it would re-enter the same gate): a converge 🔴 → `then /esq:converge <brief-path>, then /esq:advance <plan-slug>`; a `⏸` → `then /esq:build <plan-path>, then /esq:advance <plan-slug>`; a plan question (step 2, no plan committed yet) → `then /esq:plan <the verbatim plan argument>, then /esq:advance <the unit's targets>`; a user rollout step → `then /esq:advance <plan-slug>`. Return to the starting branch, take the next unit. A decision block or a plan question is then asked in **the closing round** below; the resume line reaches the report only when that round cannot settle it.
6. **A stop that needs no user authority gets one repair per plan**, shared across autopilot, converge and land: an autopilot or converge stop that is a diagnosis, or one of land's two refusals below. On the plan's branch, spawn one `esq:work plan:<slug>` agent (triage step 1's spawn rules) with triage step 1's task, the stop's named action as a quoted string in place of `<B-NNN>`. Then resume from the stopped stage: autopilot → converge → land, or converge → land (the repair commit staled the review, so converge reads it before land re-checks). A second stop of the same plan parks the unit, said in the user's terms — what is blocked and the one decision or action that unblocks it — never a merge command or a verdict word for them to decode. When its evidence shows the same cause as another parked unit's decision, it joins that decision (the closing round's grouping) instead of becoming a line of its own. Land's two refusals and their repair tasks:
   - **A regression the unit added:** land's `→ Next` reads `/esq:work "<test> — red at landing of <slug>, green on its origin"`. The repair task is that quoted string.
   - **A merge land could not reconcile:** its merge verdict is `conflict`, `ask`, `markers` or `collision` (land's `→ Next` names `/esq:worktree merge`). The repair task is `"Bring <origin> into <branch> for <slug>: esq merge begin <origin> --into <branch>, scan, settle every ledger question and every conflicted file by both sides' intent (both items kept; one item's text merged, never one side dropped), a slug minted twice gets a new slug on this branch, seal, run the tests the conflicted files reach, and report the merge commit"`. Only a conflict between two product intents the plans do not settle is the agent's to report rather than settle.
7. **After a land, send one `PushNotification`** read off the land's merge commit: `"esq:advance — <plan-slug> landed on <origin> · undo: git revert -m 1 <merge short hash>"`, so a unit can be tried the moment it lands. Then **return to the starting branch** (triage step 5) **and refresh the roadmap** (below), then re-read the refreshed `docs/ROADMAP.md` once. It is what the next unit's `needs:` are read against and what names the next snapshot unit not yet done: a `needs:` edge that land freed unblocks its waiting unit, and a snapshot entry the refresh shows shipped (evicted to `## Shipped`, or every covered item closed) is skipped, a `Next` entry included.
8. **Return to the starting branch** after a parked or blocked unit too, before the next one. **An autopilot stop that leaves uncommitted changes keeps them on the plan's branch first:** when the current branch is that plan's `**Branch:**` (never the starting branch, never its `**Origin:**`), stage exactly the paths `git status --porcelain` lists and commit them alone as `wip(<plan-slug>): phase <N> stopped, unverified — kept for the next build`, then switch back. Record `kept in wip <hash>` against the unit, with its resume line unchanged. The next `/esq:build` starts from that commit as it would from the edits left in the tree. Nothing unverified reaches the origin: the branch is unmerged, and land refuses a phase with no log entry. Leftovers from converge or land, or on any other branch, are still the dirty-tree halt, and so is a switch back that git refuses.

Never re-run a command on a plan whose run ended short beyond that one repair, never call `/esq:build` yourself, never push, and never touch a plan held in another worktree.

### The findings pass

**What the run filed, the run settles.** When every unit is taken, or the deadline passed, and you are on the starting branch over a clean tree, the backlog rows this run filed are fixed, asked or placed in the roadmap. One pass per run, never recursive: a defect the pass itself files is placed, never worked. **A halted walk runs no pass.**

**1. Read the rows:** `esq backlog added --since <starting HEAD>`. It answers the unclosed rows filed since, each with the `entry` and the plan (`carriedBy`) that already cover it. Rows on a parked unit's branch are not in it: they come with that unit's land. **Keep** the rows `Open` or `Needs-decision` whose `entry` and `carriedBy` are both `null`, leaving out the `💡 idea` rows (counted on the report's `○ left` line) and those whose `source` starts with `manual` or `work`, which the user filed. None kept → no agent, one report line, on to the closing round. A refusal → `✖ findings` with its message, and on to the closing round.

**2. Before the deadline, one worker over every kept row.** Read the clock once (`date`), with `git rev-parse HEAD`; past the deadline, spawn no worker and go to point 4. Otherwise spawn one agent as triage step 1 does (`general-purpose`, synchronous, `model: opus`, description `esq:work`, the unattended line appended) with this task:

> These backlog rows were filed by a run that is ending: `<B-a>, <B-b>, …`. Settle each in turn. Invoke the `/esq:work` slash command via the `Skill` tool **once**, with `<B-a>` as its argument, and follow its procedure exactly; for each next row, follow that same loaded procedure again instead of invoking it. Do not pass the `route` keyword, and do not invoke `/esq:plan`, `/esq:build`, `/esq:autopilot`, `/esq:grill`, `/esq:ui` or `/esq:epic`, whatever a verdict says. This pass differs from that procedure only here:
>
> - **An inline verdict** is fixed with a test that fails without the fix when that test earns its place (`esq expertise read esq:testing-pitfalls 1`), else with the check the verdict named. Run it, then commit the code and any test alone, naming the row. Do not close the row yet.
> - **A fix whose test or check fails, or that grows past inline:** undo only your own edits for that row, by editing them back and deleting the files you added, so nothing is committed and the tree is clean, then take the next row.
> - **Any other verdict** (plan, grill, ui, epic, or a gate) executes nothing. Keep one line for it: what the row needs, why, and the source files it would change.
> - **Only when a row waits on an authority the user alone holds,** return an option set instead: a one-line decision, why it is the user's, two or three lettered options each with a one-line consequence and a `do:` that runs as written, and the leaning. Each `do:` also says how it leaves the row: `esq backlog set-status <B-NNN> Dropped --reason "<why>"` for a drop or an accepted state, `Done --resolution "<what changed>"` after a change, `Open` for work still to plan. Never name an `/esq:` command in a `do:`.
> - **A row that names no failure for anyone** is `polish`: leave it untouched and say so.
> - **A new defect you meet** is filed with `esq backlog add … --source "advance: findings pass"`, never `work`, committed alone, and not worked.
>
> After the last row, if you committed any fix, run the project's own checks once, over all of them. On a red, run the failing files alone again. For each still red that one of your fixes can cause, `git revert` that fix and run those files once more; still red, `git revert` every remaining fix of this pass. A failure none of your fixes can cause reverts nothing: report it with its mechanism. Never reset, stash or discard.
>
> Then close the rows whose fix still stands, chained in one call: `esq backlog set-status <B-NNN> Done --resolution "<hash> — <what changed>"` for each, then one commit of `docs/BACKLOG.md` alone, `backlog: close <B-a>, <B-b>, … (findings pass)`.
>
> Report one line per row: the row, `fixed <hash>` · `reverted <hash> — <which check, why>` · `not fixed — <what its test showed, or why it grew> — <files>` · `needs <plan | grill | ui | epic> — <why> — <files>` · `decide` with its option set verbatim · `polish`. Then the checks you ran and their result, and any row you filed.

**3. Read the artifacts, not the narration.** Triage steps 3 and 5 apply: a dirty tree is the first halt, and you return to the starting branch. Then run point 1's verb again, with `git log --format='%h %s%n%b' <the HEAD read in point 2>..HEAD -- . ':!docs/BACKLOG.md'` in the same call: a commit touching only `docs/BACKLOG.md` files or closes a row and is never a fix. **Fixed** = the row's `Status` in `docs/BACKLOG.md` is `Done` and a commit of that range that no later one reverts names it. A row `Done` with no such commit is **inconsistent**, reported verbatim. A row still open whose commit stands (a worker that died before its checks) is placed with the finding `fix <hash> committed, project checks not proven`. Every other row still kept keeps the worker's line; one the worker never reached has none.

**4. Place what is left:** every row point 1's rule still keeps, those the worker filed included, except `polish` and the rows with a decision to ask. None → no agent. Spawn one synchronous `general-purpose` agent, description `esq:roadmap`, `model: opus`, the unattended line appended:

> Invoke the `/esq:roadmap` slash command via the `Skill` tool with this argument — /esq:advance, invoked by the user, delegates it: `place <B-a> (<the worker's line, on one line>), <B-b>, …`. Follow its procedure exactly. Report one line per row: the entry that now covers it, or why it was skipped.

It writes the why-now and the position; you author neither. **No `docs/ROADMAP.md`** → place nothing here or in point 5: in such a project the ranked backlog is the queue.

**5. After the closing round, or at once when none opens, read point 1's verb again** when a row was placed, a finding came back with a decision, asked or not, or a unit resumed. A row it still keeps (filed by a resumed unit or an apply agent, left `Open` by an answer, or left by a decision nobody answered), `polish` aside, is placed by a second and last run of point 4, never worked, and the verb read once more after it. **Placed** = that reading gives the row an `entry`; one that still has none is `✖ not placed`, with the agent's reason.

### The closing round

**A parked choice is asked, then the run finishes the unit: the user answers, never retypes a command.** **One cause, one question:** before asking, group the parked units by cause. Two blocks are one cause when their evidence names the same failing check on the same mechanism (the same field misread, the same contract red, the same defect), and a unit parked on a stop after its repair joins the group its evidence matches. Ask the group once, naming every unit it holds, with the options of the unit whose plan the fix would change. Apply the answer once, on that unit, then resume every unit of the group in unit order, the fixed one first. When the walk and the first part of the findings pass (points 1 to 4) are over, and a unit parked on a decision block or a plan question or a finding came back with a decision, send one `PushNotification` (`"esq:advance — <n> choice(s) to make, then I finish: <plan slugs and finding IDs>"`, `<n>` counting both), then ask every one of them, back to back, at most four per `AskUserQuestion`, in unit order, the findings' last, each shaped and routed as "Then ask it, and act on the answer" says. A `⏸` pause, a user rollout step and a choice whose `do:` routes `relay` are not asked: they keep their zone-2 line. On each answer, in unit order:

1. Switch to the plan's branch (unattended step 3).
2. A decision block → the chosen `do:` applied by that section's `esq:apply` agent; a plan question → `/esq:plan <the verbatim plan argument> — <the user's answer, verbatim>` as unattended step 2 spawns it.
3. Resume the unit from the stage that parked, as unattended step 4 carries it: autopilot → converge → land, with step 6's repair allowance as already spent, step 7 after a land, and step 8 at the end. The deadline does not bind it: the answer started it, and the bound is this one resume.
4. **A unit that gates again parks for good:** its block goes under the unit in zone 3, its product-terms entry and resume line in zone 2, never a second question.
5. **A finding's decision has no unit to resume:** on the starting branch, the chosen `do:` is applied by that section's `esq:apply` agent, and it settles the row too.

Then *The findings pass* point 5 places what is still uncovered.

Without `AskUserQuestion`, every parked block keeps its zone-2 line. A finding's decision that was not asked, relayed or not answered keeps one too, and its row is placed.

**A reply after the report is an answer, never a prompt to type commands.** When the user, in this session, answers a zone-2 entry in their own words (an option's letter, "go", "A for both"), that is the closing round's answer for that entry: route and apply it as above, then resume its units, one resume per answer. A "go" on an entry naming esq's own action (a stop after its repair) spawns that action as step 6's repair agent once more, then resumes the unit.

## Refresh the roadmap

**After every land, on the starting branch**, and once at the end when triage changed a row or a plan was written and nothing landed. Skip if nothing changed or the walk halted on another branch.

Run `esq roadmap refresh` (read-only) and branch on its answer — the CLI owns the facts, the rollups and the Shipped eviction, so a refresh with nothing to judge costs no agent:

- **`changed: false` and `judgments` empty** → nothing to write: report `○ roadmap unchanged`.
- **`changed: true` and `judgments` empty** → `esq roadmap refresh --write && git add docs/ROADMAP.md && git commit -m "<its subject>"`, chained in one call; report `✔ roadmap` with its `refreshed` and `evicted`.
- **`judgments` non-empty** → spawn one synchronous `general-purpose` agent, description `esq:roadmap`, `model: opus`:

  > Invoke the `/esq:roadmap` slash command via the `Skill` tool with no argument — show & refresh only, never reorder. Follow its procedure exactly. `esq roadmap refresh` returned these judgments: `<slug — kind[: plans]>, …`; settle only those entries, and for an `acceptance` judgment read only the named plans' evidence. This walk changed `<backlog IDs>` and wrote or landed `<plan paths and branches>`. Report what you refreshed, evicted, settled or flagged in one line.

Relay the answer's `missing` and `contradictions` with their `/esq:roadmap` recovery command, `nowEmpty`, and, when `rederive.notice` is true, `Order derived against an older state — /esq:roadmap plan to re-derive.` A refusal (no horizon headings) is relayed with its line to fix. Never reorder, promote or re-derive the queue yourself: new entries come only from the findings pass's delegated `/esq:roadmap place`, which orders them.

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
⚠  advance — 4 units · 5 items · 2 closed · 3 landed · 1 parked · <measured elapsed> · NEEDS YOU (1)

  1  <what is blocked for the product's user, 1–2 lines> · recommended: <the leaning, in plain words> — reply A, B or C
     (from a new session: <the resume line>)

  [1/4] B-018
    B-018  work → inline   ✔ a3f21c9, closed   (4m)
  [2/4] alias-sweep
    B-155  work → plan     ✔ planned docs/plans/<plan>.md on esq/alias-sweep   (9m)
    build  2/2 phases   (18m)
    review ⏸ parked — decision 1 in zone 2   (9m)
           <the gate block verbatim: options, consequences, do: lines, evidence>
  [3/4] my-plan
    build  ✔ 3/3 phases · review ✔ · land ✔ my-plan → main, merge 4c1d2e7 — local, not pushed   (41m)
  [4/4] redis-queue
    B-153                 ○ held in ../esquisse-redis — /esq:advance redis-queue from there, or once it is free

  ○ joined     B-157 joins B-155 — both change src/alias.ts
  ✔ findings   5 fixed (B-701 4be1c09, …) · 1 placed in Next (csv-dates) · 1 asked
      B-706    placed in csv-dates — needs a plan: two import paths parse dates apart
  ○ left       2 ideas, 1 polish (B-708, B-709, B-710)
  ✔ roadmap    <what each refresh actually updated — CLI, or settled by esq:roadmap on its judgments>
  ○ hours      unattended 5h12 of 8h — every unit started
```

Zone 2 carries a gate **only while it is still unresolved** — unanswered, unappliable, parked, or raised with no `AskUserQuestion` available. Never reprint an answered gate's options.

Add one `○ worker model  asked opus · session on <model>` line only when this session is not on Opus. There is never a `✔` or `✖` form of it.

Zone 3 has one line per item and per stage — route, outcome, elapsed — and a failing one may carry an indented `Evidence:` (≤10 lines, omitted when the outcome line says it), the only place raw subagent output appears. Name a hand-off by what it waits for, never by the verdict alone: `B-641  work → grill   ⏸ your answers needed (grill not run)`, `B-029  work → ui      ✔ rendered, ⏸ your pick`, `B-029  work → ui      ○ not rendered — B-641's grill may settle it`, `B-029  work → ui      ✔ absorbed by <brief path>`, `B-641  work → grill   ✔ grilled, brief <path>` (each item a shared grill settled names the same brief). The `hours` line states the unattended time against the 8-hour bound, and the units it left unstarted.

**The `findings` line says what became of each row the run filed, never that it was filed.** Under it, one line per row not fixed: where it was placed and why it was not fixed (the worker's reason, a reverted fix with its check, or `deadline passed`). A project-check failure no fix caused is a `✖` line with its mechanism. Other forms: nothing filed → `○ findings   none filed`; new rows already covered → `○ findings   already covered: B-a in <entry or plan slug>`; no roadmap → `○ findings   <n> ranked in the backlog (B-a, …) — no roadmap; /esq:roadmap plan orders them`. `○ left` counts the ideas and the polish, and is omitted when there are none.

**Zone 2 speaks product, zone 3 keeps the detail.** A zone-2 entry says in one or two lines what is blocked for the product's user ("rent-roll revenue imports as a monthly figure") and the recommendation in plain words, then how to answer: a letter, "go", or a step only the user can take (a push, a check on a deployed app). It never carries a `file:line`, a contract or test name, a probe field, a `do:` string or an esq command for esq's own work. The gate block verbatim (options, consequences, `do:` lines, evidence) goes under its unit in zone 3, where the answer is read from. The resume line is kept in parentheses, `(from a new session: …)`, for a user who clears the session first.

**Zone 2 is the one list of what is left to the user, and `→ Next` is its item 1, verbatim.** Never print a `→ Next` that zone 2 does not lead with: two answers to "what now" is the defect this rule exists for. Every hand-off below is a numbered zone-2 entry with its exact command, and they are ordered value first — what ships the most, soonest — first match ranking highest:
1. Halted on a dirty tree → `git status`, naming the unit that left it and that nothing after it ran, then `/esq:advance <the unsettled findings' IDs>` when there are any.
2. A decision block from the question round still unresolved → `"Run option <A|B|…>'s `do:` above, then: /esq:advance <targets>"`, carrying the run's targets through, and the same line without them on a bare run. Name no option as chosen.
3. A parked unit the closing round did not settle (not asked, relayed, gated again, or the apply failed) → the gate in product terms, units sharing its cause in the same entry, then, in parentheses, the resume line unattended step 5 gives its gate (`then /esq:converge <brief-path>, then /esq:advance <plan-slug>`, `then /esq:build <plan-path>, then /esq:advance <plan-slug>`, or `then /esq:plan <the verbatim plan argument>, then /esq:advance <the unit's targets>`); one parked on a stop after its repair → what is blocked and "reply go and I run the fix", then the same parenthesized line.
4. A rollout step `/esq:land` left to the user → its line, verbatim.
5. A unit held in another worktree → `held in <worktree path> — /esq:advance <slug> from there, or once it is free`.
6. Units not started because the deadline passed → `/esq:advance <their targets>`.
7. An item still needing a pick or a grill → `pick <direction> on <page> and record it in <brief>`, or `/esq:grill B-N: <the named ambiguity>`. An item not rendered is never here: the next `/esq:advance` renders it.
8. A unit blocked on a `Needs-decision` item → `/esq:backlog` to answer it.
9. An item paused on an unclassifiable pick, or whose repair failed → `paused by your choice — nothing to run now (resume later: /esq:work <B-NNN>)`, naming a failed repair first, never the quoted original.
10. A finding's decision still unresolved → the choice in product terms, then `(from a new session: /esq:advance <B-NNN>)`; its row is in the roadmap meanwhile.
11. A finding `✖ not placed` → `/esq:roadmap place <B-NNN>`.

Zone 2 empty: a run with targets → `/esq:advance` to walk `Now` then `Next` — never report the horizon as clear; a bare run whose findings pass placed an entry → `/esq:advance`, which takes it from `Next`; any other bare run, everything in its `Now` and `Next` snapshot closed → `/esq:roadmap` to see what moved up.

Send a `PushNotification`: `"esq:advance — <C> closed, <L> landed, <P> parked, <H> handed back, <F> finding(s) fixed, <G> placed. <halted: reason | every unit done | deadline: <n> not started>.< → <the report's → Next, verbatim>>"`, the last part only when zone 2 is not empty, and the findings counts only when not both zero. The question round's and each land's notifications do not replace it.

<!-- orch-shared:notify-ask:start -->
**Notify before you ask, too:** send `"esq:<this command> — <what gated> needs one decision: <the decision line>"` through `PushNotification` *before* the `AskUserQuestion` call, not after it.
<!-- orch-shared:notify-ask:end -->

## Constraints

- **Orchestrate only.** You write no code and no files by hand — including `docs/BACKLOG.md` and `docs/ROADMAP.md`, which you read but never edit — and your commits are the CLI-written roadmap refresh and unattended step 8's `wip(<plan-slug>)` commit of a stopped build's edits. The one other write is `esq permissions allow`, on the user's **Write the rules** pick alone: the CLI writes the untracked `.claude/settings.local.json`, and nothing is committed. Every mutation comes from a subagent following `/esq:work`, `/esq:ui`, `/esq:plan` or `/esq:roadmap`, from the one judgment-free refresh you write and commit yourself (`esq roadmap refresh --write` and its `roadmap: refresh state` commit), or from a command you run in this session: `/esq:grill` on a grill the user accepted, `/esq:autopilot … park`, `/esq:converge … park` and `/esq:land` in the unattended stage, plus one `esq:work` repair agent per plan, and, in the findings pass, its one `esq:work` worker and its `/esq:roadmap place` runs. Your git actions of your own are switching to a plan's branch, that `wip` commit on it, and returning to the starting branch — never forced, never over a dirty tree.
- **Never fix, patch, or work around** what an agent escalated — except an option the *user* chose in the round, applied verbatim by a subagent, and the one repair per plan of a stop that needs no user authority.
- **Every question comes in the one round, up front.** After `Unattended from here`, nothing is asked: a gate parks its unit, keyed by plan slug.
- **Carry every plan this run took** through `/esq:autopilot … park`, `/esq:converge … park` then `/esq:land` in this session — never `/esq:build`, never a push, never a plan whose branch `inFlight[].heldBy` places in another worktree. **Never split** (`/esq:epic`), **never grill unasked** — a grill runs only on the user's `Grill <B-a>, … now`, once per unit — and **never pick a direction**: the render is yours, the pick theirs.
- **The order is the input:** the user's targets in the order given, or `Now` then `Next`, each in file order, never re-derived, re-sorted or skipped ahead; a `needs:` edge to a later unit of the run is the one reorder.
- **One triage subagent per item and at most one plan subagent per unit, strictly sequential**, never concurrent; at most one `/esq:ui` render per run, inside its item's subagent (or one `esq:ui` subagent when that worker no longer answers), never ahead of a grill pending in its unit; plus one apply agent per decision whose approved action routes `apply`, one question round with at most one grill per unit, then per unit one autopilot, one converge and one land run per plan under the bounds they announce, one `esq:work` run per item to execute, at most one repair per plan, and a refresh after each land, no unit started past the 8-hour deadline. The findings worker is the one exception to one item per subagent: a single worker takes every kept row, once per run, and the pass never recurses, with at most two `place` runs. State that bound up front.
- **Never retry a failed item** — a failure is a finding, not a flake; the one repair per plan is the only second attempt.
- **A gate is resolved once by the user's pick, applied verbatim, and the gated item is not re-run.** Never answer one on the user's behalf, and never pick an option from an `AskUserQuestion` a subagent raised. Relaying the agent's leaning is not answering; forming your own, or acting on a prompt nobody answered, is.
- **A decision is relayed as an option set, never as a question, and a diagnosis as a diagnosis** — every option, diagnosis and action from the agent, never from you.
- **Report the bill** — items, commits, elapsed — per item and per stage, and again at the end with the hours line, even on an early halt; a failed item is reported first.
