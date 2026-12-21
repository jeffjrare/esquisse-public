---
description: Land a finished, reviewed shipping unit on the branch it started from — durable prerequisites first, then the one merge engine.
name: land
argument-hint: "<plan> [--from <n>]"
model: opus
allowed-tools: Bash(esq *)
effort: medium
---
Invocation input (may be empty): `$ARGUMENTS`. When present, `$0` is the first positional argument and `$1` the second.

**No mandate, no run.** Model invocation of this skill is legitimate only when the run and its target were explicitly asked for: delegated by `/esq:advance`, invoked by the user, on a plan that run carried (one it wrote, one resolved from the user's targets, a plan covering a named item included, or one taken from its bare `Now`/`Next` horizon), or requested by the user in their own words in this conversation, naming this command and its plan. Invoked without that explicit request — or off a description match, on your own initiative — do not guess: stop and print the exact invocation for the user to run.

Land one shipping unit into its recorded origin. Read durable prerequisites, run only verification whose proof cannot be reused, then call the merge engine, then carry the unit's rollout as far as esq can. No plan mode, subagents, finder or repairs. The merge is local; publishing it (push, deploy, release) stays the user's act, and every rollout step after it that esq can run, it runs.

The only authorized writes are **one switch to the plan's recorded branch** at prerequisite 3, **one commit of the unit's own captures** at prerequisite 4, **one evidence-backed backlog bookkeeping commit** at prerequisite 7, **one merge commit or none** through `esq merge land`, **one `release: owe <S-ids>` bookkeeping commit per rollout pass that owed a store check** (only where `docs/RELEASES.md` exists, in the destination checkout), and **what a rollout step itself orders** (an evidence file and its commit, on the branch the step names). Never edit code, plans, briefs or projections, resolve conflicts, reassign IDs or switch branches otherwise.

Before recommending `/esq:plan` for a corrective brief, ask `esq brief depth <brief>`. At `exhausted`, route remaining 🟢 to `/esq:fix <brief>` followed by review; remaining 🟡/🔴 need their actual scope/constraint or explicitly accepted debt disposition, never a third corrective plan. `/esq:fix <brief> --accept <B-IDs>` can record the user's acceptance of matched findings; merely filing Open rows cannot clear landing. Never recommend abandoning a completed plan.

## Start and CLI

Before any tool call, announce and continue in the same response:

> `/esq:land — landing one shipping unit. Bound: no subagents, at most one switch to the plan's branch, only the commands esq gate verify decides to run (on a red, at most its failing tests alone at HEAD and at the origin, and one re-run of the command), at most one commit of the unit's own captures and one backlog bookkeeping commit, exactly one merge commit or none, then each rollout step esq can run, once, up to the first one that is the user's, and in a project with `docs/RELEASES.md` one `release: owe` commit per rollout pass that owed a store check.`

Stop at the bound and report anything not covered.

<!-- shared:resolve-cli:start -->
`esq` comes from the plugin's `PATH`: call it directly, never probe it first (`which`, `command -v`). If that call answers "command not found", run `"$CLAUDE_PLUGIN_ROOT/bin/esq"` — same command, explicit path. Stop only when neither runs, and say so in one line; never recompute by hand what the CLI owns.
<!-- shared:resolve-cli:end -->

The CLI owns branch/unit/coverage/destination facts, ledger validity, projection freshness and verification reuse. You judge delivery evidence and whether actual output meets a verification step's PASS criterion. No manual landing fallback.

Read each needed file or slice once and retain it; re-read only after a write or the explicit moving-state checks below. Batch independent readers. Chain ordered writes with `&&`; serialize same-file writes and all Git mutations.

## Preflight

1. Require `$0` to name a plan under `docs/plans/`, excluding `*.brief.md` and `*.log.md`. Missing → stop with `/esq:land docs/plans/<date>-<slug>.md`. Never choose the newest plan for a merge. `--from <n>` in `$ARGUMENTS` is a rollout re-entry: the user did the steps before `n`.
2. Batch `git status --porcelain`, `esq branch check <plan>`, `esq validate` and `esq projections`. Collect every result independently: check/validate may exit 1 with usable JSON, so do not short-circuit these readers with `&&`. Retain the branch verdict's head, recorded, origin, landed, unit (its `decisions` included), coverage, destination, removed and onward.
3. Announce `Landing <slug> — <recorded> → <origin>.` With no origin: `Landing <slug> — legacy plan, nothing to land.`

## Prerequisites — first failure stops

Keep this exact order. Steps 1–11 use preflight facts except the captures commit in 4 and the bounded research/write in 7; verification comes only after them. A stop names the remedy and what did not run. Any backlog closure already committed in 7 stands even if landing later stops.

1. **Already landed:** `landed === true` or `'equivalent'` → report already landed, run no verification or merge, and go to **Rollout** from step `n` when `--from <n>` was given; otherwise stop. Read this **before refuse**: inspection from the destination may be a branch mismatch, and a deleted source branch may still be proved landed. `null` proves nothing; continue.
2. **Origin:** `origin === null` → `○ not landed legacy plan — it records no **Origin:**`; a no-op, not a failure.
3. **Branch:** `mismatch` (the plan may exist only on `recorded`) over an empty porcelain → `git switch <recorded>` yourself, confirm `git branch --show-current` reads it back, then run Preflight 2 once more and restart at prerequisite 1: the merge takes `recorded` into `origin` whichever branch you stand on, so the switch decides nothing. Never ask it. A non-empty porcelain, a switch git refuses, or `mismatch` again after it → stop with `git switch <recorded>`, then this command again. `detached` → that same stop: commits on a detached HEAD would be orphaned. Owned-elsewhere → relay reason verbatim and the attended `/esq:worktree merge <recorded> into <origin>` route. Any other `refuse: true` → stop. Never repair a header yourself.
4. **Clean tree:** porcelain output → stop, `git status`; user work is not yours to commit or discard. **Except esq's own files:** when every porcelain path lies under a unit plan's `docs/plans/<plan-stem>.assets/` or `docs/plans/<plan-stem>.ui/`, or is that stem's `.brief.md` (stems from `unit.plans`), build or ui wrote them and left them behind — commit them, never ask: `git add -- <those paths> && git commit -m "plan(<slug>): commit esq files left uncommitted"`, re-run `esq branch check <plan>` and carry it forward like prerequisite 7's commit. The gate and review coverage treat those paths as bookkeeping, so no proof and no review goes stale. One path anywhere else → the stop above, for the whole tree.
5. **Whole unit complete:** `unit.incomplete` must be empty. It lists oldest-first plan/state/phase for every same-Branch plan neither complete nor recorded abandoned, including ready, paused, no-phases and invalid. Stop on the first: `/esq:build <plan>` for a buildable plan; a no-phases/invalid file needs its ledger defect resolved, not a build that cannot run. Offer the user's alternative: `esq plan abandon <plan> --reason "<why>" && git commit -m "plan(abandoned): <slug>" -- <plan>`. Never abandon yourself. Deletion is not abandonment; abandoned plans' promised rows and live briefs remain owed.
6. **Ledgers parse:** require `esq validate`'s `valid: true`; otherwise quote findings and stop with that diagnostic. Its `advisories` (an open row with no priority) are triage the user does whenever they choose: never a stop, an ask or a `→ Next`.
7. **Backlog disposed:** follow the disposition procedure below. Both `unit.open` and `unit.promised` must be empty afterward.
8. **No live findings:** `unit.findings` must be empty. These are existing corrective briefs whose Source joins a unit plan; never reconstruct deleted briefs. Across findings, 🔴 wins → `/esq:converge <brief>` to put the decision to the user; else 🟢 → `/esq:fix <brief>`; else `/esq:plan <brief>`. Report and stop, never run the finder/fixer.
9. **Removals accounted for:** `removed.uncovered` must be empty — every source module the unit deleted or left without an importer is named by a unit plan's `## Capability inventory`. Non-empty → stop, listing each path: `/esq:review <plan>` names the feature each powered and puts any drop to the user, even over a recorded clean review. `removed: null` (git could not answer) reports `○ removals not read` and continues.
10. **Review coverage:** require `coverage.verdict === "covered"`, using the CLI's unit-wide verdict. Stale → `/esq:review <coverage.plan>`, naming changed paths; corrected → the same target, one delta review after fixes; unproven → a first review. In each case use the input plan only when coverage.plan is null. Offer `/esq:converge <target>` as an unattended alternative, never a prerequisite. Do not infer coverage from headers, brief existence or commit subjects.
11. **Usable destination:** `destination.usable: true` continues, whether `here` or a clean linked `worktree`. False → report the site's reason and command **verbatim**, including its path, and stop before expensive verification. Never detach, switch, unlock, prune or remove another checkout.
12. **Owed verification passes:** run the verification procedure below.
13. **Assert the verified HEAD and merge:** one ordered call:
    `esq branch check <plan> --at <gate-head> && esq merge land --plan <plan>`.
    The first JSON is the branch assertion; the second exists only if it passed. `moved` means nothing merged or switched: report `moved during verification` and `/esq:land <plan>`. Pass only the plan to merge land, never caller-resolved refs or destination. The primitive reads Branch/Origin itself through safeRef and rechecks the landing site immediately before writing.

### Backlog disposition — prerequisite 7

List each owed row's id, status and source. Membership is the plans sharing Branch, not filename resemblance. Unit completion/review never proves all promises delivered.

- **unit.open:** never close here, even if also promised. Give the user's pair: fix → `/esq:work <id>`; accept unfixed → `/esq:backlog <id> dropped`. After recording any independent proved promises below, stop while it stands.
- **unit.promised:** research the row's whole promised outcome against the unit plans' Done looks like, execution logs and relevant committed work. Reuse evidence already held. **Delivered whole and verified, with a concrete commit/log citation** → close without asking:
  `esq backlog set-status <id> Done --by <delivering-plan-slug> --resolution "<delivery and verification citation>"`.
  The canonical value is `Done`; the CLI writes Status, provenance and Resolution together. Never call the user-reserved backlog skill.
- **Partly delivered, with a citation for the delivered part** → split it, never ask: `esq backlog add --type <its type> --concern <its concern> --layer <its layer> --summary "<what is still missing> (remainder of <id>)" --source "remainder: <slug> · of <id>"` — the original's values when valid; a legacy parent with a blank concern or layer, or a drifted type (`⚡ perf`), is classified and its type normalized here, from the evidence you hold, then close `<id>` `Done` with `--resolution "<what was delivered, and its citation>; remainder → <new id>"`, both in the backlog commit below. Whether the remainder is still wanted is the user's triage, whenever they choose, never a landing stop.
- Clearly undelivered as a whole → keep open and name `/esq:plan implement <id>: <summary>`. No closure from inference or to clear a gate.
- A row whose unit plan recorded a run-set verdict follows it, never a delivered/not-delivered choice, and **never holds the merge**: a measurement does not gate delivery (`D-a-measurement-verdict-is-settled-under-mandate`). Target met → close `Done` citing the verdict. A named next lever → split it like a partial delivery above: the remainder row's summary is the lever and what the run set left unmet or not observed, then close `<id>` `Done` with what the unit shipped and the verdict citation; `→ remainder <new id>`. No lever within the stated bound → `esq backlog set-status <id> Dropped --reason "accepted limit: <verdict citation>"`. All in the same backlog commit as proved rows.

Close all proved rows in ordered CLI calls, then one commit:
`git add docs/BACKLOG.md && git commit -m "backlog: close <n> row(s) delivered by <slug>"`.

Immediately re-run `esq branch check <plan>` and carry its updated head/unit/coverage forward; the bookkeeping moved HEAD but does not itself stale review or phase proof. If rows remain, stop after recording the proved subset. Closures stand on later refusal; name their evidence and bookkeeping hash. No other backlog edits are authorized.

### Verification — prerequisite 12

Call `esq gate verify --unit <plan>`, without `--workers-moved`, in the **invoking source checkout**, never the destination checkout. Retain its full head and compare it to the latest branch-check head **before executing any returned step**. Different → stop without running commands; report moved during verification and offer this landing again.

The gate covers all same-Branch plans, excluding abandoned unbuilt phases, and returns `commands`, `unresolved` and unit plans. Follow its decisions:
- `reuse`: use the existing PASS; never rerun for reassurance.
- `run`: execute each distinct returned command exactly once, even if several phases/plans named it.
- `resolved: false`: inspect and perform each full step; never skip or deduplicate it, or execute a lone document path as a command. If its action cannot be resolved, report the original step as unverified and stop landing; absence from `commands` is not a PASS.

Judge output against the returned **step text**, with its plan/phase, not exit 0 alone: a no-match grep can pass at exit 1. No replacement command or inferred suite subsumption, and no retry for its own sake.

**A red is diagnosed here, never handed to the user to reproduce.** Running a test is the run's work: a `→ Next` asking the user to re-run a command and report back is the defect this rule removes. Before stopping, in this order, each once:
1. **Its failing tests alone, at HEAD and at the unit's `**Origin:**`** (the runner's own file argument; the Origin in a detached `git worktree`, its untracked dependency directories linked rather than reinstalled — unless the unit changed a dependency manifest or lockfile, then installed there from the Origin's own lockfile, since HEAD's would load the wrong packages — removed afterwards). Match failures by test name and message, never by line number.
2. **Red at both, the same way** → inherited, not this unit's: the step reads "this unit adds none" and is PASS. Merging adds no failure to the destination; report both readings as one `✔` line naming the inherited tests.
3. **Red alone at HEAD, green at the Origin** → this unit's regression, whether or not the unit touched that file: landing stops.
4. **Green alone at HEAD** → re-run the original command once. Green → a flake: PASS, reported as `○ flaky <test> — red in the full run, green alone and on re-run`. Red again → run the original command once at the Origin: red the same way → inherited (2); otherwise this unit's regression (3).
5. **Red from local state the repo does not track** (a gitignored `.env` value, a stale process on the port, a cache, a local test database still behind the branch's migrations), shown by the same tests going green with that state neutralized → the fix is the run's, never a NEEDS YOU: change it in place (comment out the line, stop the process, clear the cache, run the project's test-database migrate script), re-run the original command once and judge that run. Report `✔ <file:line> changed — undo: <the exact reverse>`. Only a value you would have to invent (a secret, a credential) or data that is not disposable goes to the user. A database the test suite itself writes to (a `:test` migrate script, a test env file pointing at localhost) is disposable: bring it to HEAD's schema yourself, destructive migrations included, and give as its undo the command that rebuilds it at the Origin; a local dev database holding the user's own records is migrated too, after a dump you take under `<git-dir>/esq/` whose restore command is the undo; only a remote database is not yours.

**A command the harness stopped for memory pressure has no verdict yet, and is never handed back.** Stop every process this unit's runs left behind (dev servers, watchers, test workers from earlier phases), re-run the same command once in the foreground, and judge that run. Only a second stop reaches the user, quoting what the harness said.

A regression stops landing with the failing step, plan, phase, at most ten output lines and each diagnostic reading; its `→ Next` is `/esq:work "<test> — red at landing of <slug>, green on its origin"`, then `/esq:land <plan>`.

An unrunnable command stops landing as unverified, even if a historical build logged a substitute. Report the original step and diagnosis for a prospective plan correction through build (unfinished phase) or the existing check/review → fix route (completed phase). Land makes no amendment and transfers no PASS; the corrected obligation needs its own proof under the normal freshness rules.

Reuse is the CLI's decision over recorded verified blocks, full commits, exact green commands and permitted changes, including any valid step-declared reads. Never recreate that algorithm. Bookkeeping is harmless only when it does not change an input named by the command or covered by its valid reads declaration; this includes plan logs and review/abandonment fields when the command reads that plan. Roadmap, epic and projection changes are not blanket harmless exemptions. Do not rewrite completed obligations to obtain reuse.

Before waiting on a slow command, print `⏳ <command> — expected <duration>, deadline <deadline>`. Expected duration comes from the plan/log; if absent, write expected unknown.

<!-- shared:collect-once:start -->
- **Collect a finite background check once, keeping the cache warm.** Wait under a deadline or on actual process/task completion, never with an unbounded sentinel or a tight status poll. A wait that can pass 4 minutes is taken in foreground slices of at most 4 minutes each (a wait bounded under 240 s that returns as soon as the run ends), then the output is read once: a turn idle past 5 minutes rewrites the whole context at 1.25×, a slice re-reads it at 0.1×. Use the collection primitive named by the launch result; do not assume an unavailable `TaskOutput` or `BashOutput`.
<!-- shared:collect-once:end -->

Confirm every process group this gate launched has ended before merging or reporting. A late collection or notification cannot change a failed result into a pass.

**No landing journal:** a green check run here is not recorded. If the merge then refuses, the next invocation may owe it again; only durable phase proof is reusable.

### Rollout — after the merge

Runs after `✔ landed` (from step 1) or on an already-landed unit with `--from <n>`. Number `unit.rollout` 1…N in its order. A step is **the user's** when it is tagged `(user)`, publishes (push, deploy, release, a merge into a branch other than the landing destination), or needs the user's own account, browser session, credentials or judgment that no command reaches. A step tagged `(user)` that a command can settle (an HTTP response, a log line, a row, a mail in the local mailbox, an ssh read) is esq's: run it and judge it. A step tagged `(store)` or `(store: <stores>)` is owed to the next store build, per § Store releases below; with no `docs/RELEASES.md` it is the user's, like `(user)`. Every other step is **esq's**: a command, a read of a live URL, an evidence write and the commit the step orders. Never push or publish, whatever a step says — that step is the user's.

From the start step, in order: run each esq step **once**, judged against its text like an `(auto)` step (`⏳` line before a slow one). A red stops the rollout — the merge stands — with the step, at most ten output lines and `/esq:land <plan> --from <k>` once fixed. At the first user step `k`, stop: it is NEEDS YOU (1), verbatim with its source, and **every later user step follows it in the same list, numbered** — one answer round, never one stop per step; when a later esq step consumes the user's answer (a confirmation, an observed value), ask for it in the same item. A user step never holds a push to the test environment: one that only protects production waits behind it. **After a push the user did or authorized in this session, read the deploy before any step or ask that looks at the deployed app:** the CI run's verdict for that branch and commit (on GitHub `gh run list --branch <b> --commit <sha>`, waited under the collect-once rule) and the deployed version where the app exposes one. Red, or an older version → diagnose it like a red step; never hand the user a check of code that did not reach the environment. When the user confirms in this session, continue from `k+1` with the facts already held — no new verdict read, no prerequisite re-run. A step that writes evidence follows the plan's own instruction for where and how to commit; switching branches for it needs a clean tree, and you switch back after.

### Store releases — only where `docs/RELEASES.md` exists

A project without that file sees none of this: every call below is chained behind `[ -f docs/RELEASES.md ] &&` in the same shell call, so it spends no esq subprocess, and the report gains no line. Every call runs in the merge's `site.path`, the destination checkout (it may be a linked worktree); on a `--from` re-entry, in the destination the branch verdict names. The owed row is committed where the unit landed.

- **The batch fact.** After `✔ landed` from a merge this run made, run once, in the same call as the existence test: `[ -f docs/RELEASES.md ] && esq release status --merge <merge-commit>`. Non-empty `touched` → one Facts line, `○ store batch — <batch.count> since <Store name> <live.version> · … (reaches the apps with the next build)`, one `<count> since <Store> <live>` clause per store. When a unit plan says the work fixes something users have in a live store version, the line may add the fact `live in <Store> <version>`. Empty `touched`, or no ledger → no line.
- **A `(store)` or `(store: <stores>)` rollout step** is neither esq's to run nor the user's to stop on: it waits on the next store build. Call `esq release owe <plan> <n>` (`n` its number in `unit.rollout`), report `○ owed on the next store build — S-<id>` under Rollout, and continue with the next step. It is never NEEDS YOU and never the step the rollout stops at. After the pass, commit the ledger once when an `owe` answered `created: true`: `git add docs/RELEASES.md && git commit -m "release: owe <S-ids>"`. A repeat landing's `owe` answers the existing row with `created: false` and commits nothing. The owner closes the row later through `/esq:release`, and the row's recorded resume finishes the rollout.
- **A push ask while a review is pending.** When the status answer's `holds` is non-empty and `touchedHold` is non-empty, the push step's ask carries one line per hold: `⚠ <Store name> <version> in review since <since> — this push restarts <touchedHold paths>`. It is a fact on the ask, never a stop of its own.

**Land never offers, proposes, recommends or schedules a store build**, whatever the batch's size or age, and whatever the unit fixed. A build is never in `→ Next`, never in NEEDS YOU and never in a Facts line beyond the batch line above. Cutting one is the owner's call, through `/esq:release cut`.

## Read the merge result

- Success: exit 0, `landed: true`, commit, destination and site. A non-empty `renumbered` means a backlog ID both branches minted after the fork was given a free number on the incoming branch, before the merge (one `backlog: renumber` commit there): report each `from → to` as one Facts line, never as a question.
- Refusal: exit 1, `landed: false`, verdict, reason and, when safe refs are known, command. Verdicts include plan, legacy, unsafe, destination, dirty, absent, self, up-to-date, merge-in-progress, conflict, collision, ask, markers and refused. A collision verdict is what remains after the primitive's own renumbering: a decision slug minted twice, or a backlog ID it could not move (its reason says why).
- Up-to-date and legacy are no-ops, not failures. Destination can become unusable during verification; the primitive checks it again.
- Relay command **verbatim**. If cwd is non-null, both ask and Next must say `in <cwd>: <command>`. Never invent a merge line, echo unsafe refs or repair missing authority to manufacture a command. A missing/unsafe-header refusal with command null reports the field to correct.
- The primitive aborts refused landings and restores the merge checkout's starting branch. Never retry it, resolve an ask/collision, stage a merge or run Git merge machinery yourself. The separate backlog commit, if any, remains.

## Report and next action

A question the user asks afterwards about what the landed feature does is answered from the unit's plan decisions and the code, read again, never from memory of the run.

<!-- shared:unease-reopens-premise:start -->
**Unease reopens the premise.** When the user reacts to what was built with unease rather than a named defect ("weird", "confusing", "why two?"), first re-ask the premise: the user's job in one sentence, how the `**Norm:**` references serve it (none recorded: at most 3 searches on the job), and whether the shipped shape departs from it. Say so plainly when it does and propose the norm-following shape. How the build matches its plan comes after, and never answers the unease.
<!-- shared:unease-reopens-premise:end -->

<!-- conclusion:start -->
Conclude with three zones, no preamble:

1. **Headline:** `<glyph> land — <slug> · <outcome/counters> · <measured elapsed> · NEEDS YOU (<n>)`. ✔ no user need, ⚠ a user gate, ✖ unable to do the job. Omit NEEDS YOU when empty; never soften an open gate.
2. **User needs:** numbered action-first asks with exact executable commands. Preserve genuine product choices' 🔴 options; copy manual verification verbatim with bracketed starting state. Omit on ✔. Ask only for user-owned intent/authorization, not a diagnosis the run can settle. A gitignored file, a local process or a cache is not user-owned for this purpose: fix it and report the undo.
3. **Facts:** glyph, label, value, evidence. ✔ happened, ○ deliberately not, ✖ failed. Collapse empty categories; explicitly name prerequisites/verification skipped after a stop.
<!-- conclusion:end -->

Always include:
- **Branch, when prerequisite 3 switched:** `✔ switched <starting branch> → <recorded>`.
- **Landing:** `✔ landed <commit> <branch> → <destination>`, `✔ already landed <branch> → <origin>`, or `○ not landed <reason> <remedy>`. For site.verdict worktree, name the directory where the merge happened.
- **Closures, if any:** IDs, delivery evidence and bookkeeping commit, including on a later refusal; likewise `✔ captures committed <n> <hash>` when prerequisite 4 committed some.
- **Verification whenever the gate ran:** `<n> commands run, <m> reused across <p> plans (proved on <short hash>)`; show `0 reused`, not an omitted clause. Use returned proof hashes; do not invent a shared proof if they differ.
- **Rollout, whenever `unit.rollout` is non-empty:** under `Rollout`, each step numbered, with its source (`<plan> · plan` or `<plan> · Phase N`): `✔` ran, with its evidence; `→ you` the user step it stopped at; `○` not reached; `○ owed on the next store build — S-<id>` for a `(store…)` step. Only the step it stopped at counts as NEEDS YOU.
- **Decided for you, whenever `unit.decisions` is non-empty:** once, under `Decided for you`, grouped Product / Architecture / Design (empty hats omitted), one `○` line each `<decision> · <plan> Phase N`, its `undo:` kept as written. It never stops, gates or adds to NEEDS YOU, and lands exactly as without it: silence is consent, because the merge is local and reversible. A reversal the user asks for is ordinary work, `/esq:work "<the undo>"`.
- **Every non-fresh projection:** `○ advisory <name> <verdict> — <owner>`, arch before spec. Include even when landing stops; never count advice as NEEDS YOU, make it Next, or run its owner.
- Passed prerequisites and measured elapsed, even on early stop.

Last line is `→ Next`, nothing after it. Repeat the first executable ask or name the decision then `/esq:land <plan>`. Choose the remedy for the stopping prerequisite: branch switch; git status; first incomplete plan's build/ledger repair; validate finding; actual backlog implementation/choice; brief action; removals review; coverage review; destination.command; for a failing auto step, the regression route above, never a command for the user to run and report; this landing for moved; merge result.command with cwd. Never let a generic backlog choice replace a clearly undelivered item's implementation command.

Stopped at user rollout step `k` → `→ Next: <step k, action-first> — then say done here, or later /esq:land <plan> --from <k+1>`. Landed/already landed (including up-to-date) with no rollout left → `nothing to run — the merge is local, and publishing it is a separate step`, **unless the branch check's `onward` is non-null**: the destination is another unit's branch, so nothing reached users yet and the work still owed is that parent's. Add one `○ onward  <onward.branch> — <its incomplete plans with state/phase, or complete> · lands into <onward.origin>, where its rollout runs` fact, and make `→ Next` the parent's: `/esq:build <first incomplete plan>` when it is `paused`, `/esq:autopilot <it>` when `ready`, else `/esq:land <onward.plans[0]>`. Never `nothing to run` while `onward` is non-null. **Nor while another unit is in flight:** after a landing with `onward` null, run `esq state` once and read `inFlight`, leaving out the unit just landed. If any unit remains, its next step is the `→ Next`, never `nothing to run`. Pick first a unit whose `planned` IDs share a `## Now`/`Next` roadmap entry with the landed unit's items (`roadmap.entries[].covers`), then the first in roadmap order, then the first listed. Write it as `git switch <its branch>`, then `/esq:autopilot <plan>` when it is `ready` with two or more phases left, else `/esq:build <plan>`. Add one `○ still in flight  <branch> — <items> · <state, phase>` line for each other remaining unit. **Nor while the roadmap holds work:** with nothing in flight either, run `esq roadmap refresh` once (read-only) and take its `entries` whose `rollup` is neither `done` nor `blocked`, `Now` first, then `Next`. Any → one `○ roadmap  <horizon>: <up to three slugs> (+<n> more)` fact and `→ Next: /esq:advance`, which walks them; `nothing to run` only when none remains or there is no roadmap. Publishing stays a `○` fact (`the merge is local; publishing it is yours`), never the `→ Next` while work is in flight or queued. Legacy → no landing to run. Never lower readiness requirements or turn projection advice into a requirement.
