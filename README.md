# esquisse

You ask an AI coding session for a feature. Halfway through it loses the plan,
it calls the work done without proof that it works, and you are the one who
clicks through the app to find out what broke.

**esquisse is a Claude Code plugin that takes a feature from idea to merged code
and shows its work.** Each feature gets a plan whose checks are written before the
code, one verified commit per task, a review against what the feature was for, and
a local merge. Plans, backlog and decisions live as Markdown in your repository, so
a fresh session picks up where the last one stopped. You decide intent, design and
priority; you are never its tester. (*Esquisse* is French for the sketch before
construction.)

## Install

You need Claude Code with plugin support, Node.js and Git. The plugin has no npm
dependencies.

In Claude Code:

```text
/plugin marketplace add jeffjrare/esquisse-public
/plugin install esq@esquisse
```

Restart Claude Code. The commands appear as `/esq:<name>`. To pick up a new
version later, run `/plugin marketplace update esquisse`, then restart.

Want to hack on esquisse itself? Clone the repository and see
[docs/MAINTAINING.md](docs/MAINTAINING.md).

## Run one command

`/esq:advance` is the entry point. It plans, builds, reviews and merges locally,
and stops only for what is yours to decide: intent, priority, a tradeoff.

- **New project:** commit your brief to `docs/` and run `/esq:advance docs/brief.md`.
  It turns the brief into a backlog and a roadmap, then works the first items.
- **Existing codebase:** `/esq:work <what you want>` records the item and does it
  when it is small; otherwise it hands you `/esq:advance B-NNN`, which takes it
  from plan to local merge.
- **A batch to hand off:** `/esq:advance B-211 B-213 my-plan B-205` takes backlog
  items, roadmap entries and plans in the order you give, asks every question in one
  sitting at the start, then runs unattended: a choice that comes up later, or a
  build that fails, parks its unit while the others go on; a choice is asked at the end,
  and your answer finishes that unit.
- **The roadmap, hands off:** `/esq:advance` alone works the roadmap's `Now`
  entries, then its `Next` ones, the same way.
- **Lost?** `/esq:status` shows where things stand and the next step, and changes
  nothing.

Nothing is pushed: publishing stays yours. Each step `/esq:advance` runs is also a
command of its own, in the [reference](#command-reference) below.

## One feature, plan to merge

A real feature of this repository, taken by esq from its plan to a local
merge: four task commits, a verified phase, a review, then the merge.

<!-- proof:start -->
```text
plan     82ce63a  plan: cut-build-fixed-context-load
build    d7f6818  feat(expertise): esq expertise read answers
                  a module's chosen sections
build    ca58374  feat(next-phase): the preflight answers only
                  the keys build reads
build    8b15428  feat(build): manual-verification and
                  visual-craft load at the walk
build    a5c326c  feat(hook): the session note points at
                  section reads
verify   29ca304  plan(cut-build-fixed-context-load): log phase 1
                  execution
review   18b7374  plan(reviewed): cut-build-fixed-context-load
                  at 29ca304
close    6ffa1fe  backlog: close 1 row(s) delivered by
                  cut-build-fixed-context-load
land     53faa55  merge: esq/cut-build-fixed-context-load into main
```
<!-- proof:end -->

Its [plan file](docs/plans/2026-12-05-cut-build-fixed-context-load.md) keeps
the execution log: what the phase verified, at which commit, and the one
call it made for you, with how to undo it.

## What it optimizes for

**The most shipped features you actually value.** Everything else is a constraint
on that, never a rival to it:

- **Value first.** A plan is written against what the feature is for, and review
  checks that this goal was delivered, not only that the code is sound. Every order
  esq proposes (the roadmap, a suggested priority, the next step) puts what you and
  your users get first; the rest follows common sense.
- **Cost is a requirement.** The whole workflow counts — model calls, context, tool
  round trips, subagents, elapsed time and repeated work — and stays proportionate
  to the value. Verification that still holds is reused; the same answer is never
  paid for twice.
- **It never blocks on what it can settle.** You decide product, architecture and
  design; intent, priority and tradeoffs on your constraints come to you. Anything
  it can find by reading, running or reasoning, it settles itself — and you are
  never its tester. A decision that is yours comes with options, consequences and a
  runnable next step.
- **Design is part of the feature.** Hierarchy, typography, interaction and
  feedback count as value. UI work is planned with its empty, loading, error and
  success states, and reviewed as part of the delivery. Right-sizing trims
  speculative generality, never design, and generalizes on evidence: a plan extracts
  a copy that must change with others, or serves a next consumer already recorded,
  and a review reports a change that adds such a copy.
- **Deterministic where it can be.** A dependency-free CLI owns structure, IDs and
  invariants; the model spends tokens only on judgment.

And two guarantees on how work gets done:

- **Every phase is verified, at the cost it earns.** Each plan phase has a
  deliverable and an explicit check matched to the failure it can catch — no audits
  of audits — and the result is recorded in the plan.
- **Nothing pushes.** Work lands with a local merge into the branch it started from.
  Publishing stays in your hands.

These are design commitments, not a claim of measured savings on every task.

## Commands

| Command | Purpose | Main result |
|---|---|---|
| `/esq:grill <idea>` | Resolve scope and consequential choices before planning, after reading by section the expertise modules the subject calls for (at most 5), a domain your code does not hold yet included; a choice your reference stack covers is not asked; for anything a person will see, it first checks how 2–3 established products serve the same job (at most 3 web searches per load-bearing decision) and asks you only when it proposes to depart from that norm, today's code counting as a cost, never the reason | A brief in `docs/plans/` carrying the `**Norm:**` it found (the job, each reference product with its URL and date), its `**Expertise:**` line (the modules read, or `none`) that `/esq:plan` inherits, and, for a reported failure, a fix the size of the failure; with `ESQ_CODEX=on`, a blind Codex pass (the task text sent out, effort `medium`, ≤5 min background, waited for) for at most 8 hidden assumptions, edge cases or contradictions with the code, folded into the rounds or the brief |
| `/esq:plan <brief-or-task>` | Design the work and its verifiable phases, starting architecture choices from your reference stack and reading by section the expertise modules its brief's `**Expertise:**` line names (or, with no such line, the ones its subject calls for), plus those its files or its stack touch; a shape a person will see starts from the brief's `**Norm:**` (checked the same way when there is no brief), a departure from it asked, never inferred, and a reported failure gets the fix for the failure | A plan committed on its own branch, its checks tried against the repository first, citing any lesson from `docs/LESSONS.md` that changed its design, each phase naming the expertise it loads, a backlog row for a domain no module or project skill covers, and a row for each candidate the brief left out of scope; when it replaces a surface, the inventory of what that surface did, any drop asked first |
| `/esq:build <plan>` | Implement and verify one phase, then stop, weighing the lessons earlier cycles left on its files and reading the expertise modules they touch or the plan names; before a plan's first phase, while its branch holds no code yet, it first merges in what landed on the branch it started from; a plan's last phase also re-runs the earlier phases' checks its own work made stale, and repairs any it broke, so landing finds nothing left to fix; a layout or approach the plan wrote that keeps it from what its Done promises is corrected and recorded, never asked | Task commits and an execution-log entry; a repo fact in `docs/LESSONS.md` for a trap the phase hit and verified itself |
| `/esq:review <plan-or-commit-or-range>`, `/esq:review security` | Assess the delivered goal, what it removed, correctness, security, UX and design, against the expertise modules the change touches or its plan names, reading what a person sees as a first-timer against the `**Norm:**`; `security` audits the whole committed tree at `HEAD` against every security module its stack or code shows, reading at most 250 KB of source per run | Review findings, each marked `(repeats L-<id>)` when it repeats a defect a lesson recorded; a departure from the norm nobody chose put to you as a decision; the calls build decided for you by hat; a corrective brief when needed; with `ESQ_CODEX=on`, a blind Codex review (the filtered diff sent out, capped at 200 KB, effort `medium`, ≤5 min background, waited for) judged into the findings. `security`: one fixes brief (`Source: … audit@<hash>`) with a `## Coverage` record of the modules and entry-point groups read, and a backlog row naming the groups not reached, which the next `/esq:review security` resumes from; no brief on a clean, complete run; never Codex |
| `/esq:fix <fixes-brief> [--accept B-NNN,...]` | Apply safe corrections or record explicitly accepted findings | Verified fix commits and updated findings; a lesson in `docs/LESSONS.md` for a fix whose contrast recurs beyond its line; on a plan-less brief, the re-review of its fix commits (`<base>..<last fix>`, the audited commit as base for a security audit's brief) |
| `/esq:land <plan>` | Verify readiness and merge the work into the branch it started from; run from another branch over a clean tree, it switches to the plan's branch itself; a backlog ID both branches minted is renumbered on the incoming branch, never asked | A local merge or an explained refusal, then every rollout step esq can run, and the next plan still in flight; never a push. In a project with `docs/RELEASES.md`, one fact line on what the merge adds to each store's next build and the device checks it owes that build; never a build proposed |
| `/esq:release [<store> <event> \| cut [<version>] [--at <commit>] [--stores …] \| init \| import <path>]` | In a project that ships to Google Play or the App Store: see what each store has live, in review and held, what has been pushed since each live version and which device checks wait on the next build; record what a store console said; cut a build only when you ask — never suggested, whatever the batch's size or age | `docs/RELEASES.md` facts and one `release:` commit per recorded event; a cut writes `docs/releases/<version>.md` with paste-ready notes per store and listing language, each store's covering everything since its own live version, bumps one version for every store, commits, hands you the push and, once you confirm it, runs each store's declared build command once; never pushes or submits |
| `/esq:check <plan>` | Diagnose missed tasks, divergence and unplanned work phase by phase | A report and corrective brief; no review coverage |
| `/esq:work [item-or-text] [route]` | Investigate one item; do it now if trivial, reading first, by section, at most two expertise modules that cover the file it changes, otherwise recommend the method | Code commit and backlog close for small work; otherwise the next command — `/esq:advance B-NNN` when it needs a plan, a grill or a screen direction |
| `/esq:backlog [text-or-IDs]` | Capture, list, prioritize and update tasks, each classified by type, concern and layer (`app`/`infra`) when it is filed; `publish` exports them | `docs/BACKLOG.md`; `publish` writes a CSV, and a Google Sheet when a connector is available |
| `/esq:sweep` | Reconcile backlog items against evidence of delivery | Backlog closures; questions only for unresolved cases |
| `/esq:roadmap [plan-or-edit]` | Show and refresh the queue; `plan` derives its order under your recorded criterion (lens) and shows what the open work is made of | `docs/ROADMAP.md`; backlog concern, layer, priority and rank updates when ordering; a concern × layer and type table above the order, and a rebalance proposal when the head of the queue is short on user value |
| `/esq:advance [B-NNN \| entry \| plan …] \| docs/<brief>.md` | The one entry point: set up a new project from its brief, then take the targets you name (backlog items, roadmap entries, plans; several at once, in your order) or, with no argument, the roadmap's `Now` then `Next` entries, render UI directions, check whether the walk would stop on a permission prompt, ask you everything in one round up front, then run unattended | For a project esq has not set up (imported specs in `docs/`, or the brief you name), the `/esq:harvest` intake and a first roadmap before the walk; inline fixes, rendered directions, grills you accept, the allow rules in `.claude/settings.local.json` when you pick **Write the rules**; then per unit, within an 8-hour bound stated up front, one plan, built, reviewed and landed locally, a plan already in flight carried too unless another worktree holds its branch; one repair per plan for a stop that needs no answer from you; a build that stops keeps its edits in one `wip` commit on its own branch, so the other units go on; a gate parks its unit, is asked at the end, and your answer resumes that unit once; units blocked by the same cause get one question, and the answer resumes them all; a second gate reaches the final report in product terms, and a reply there (a letter, "go") is your answer, with no command to type; the roadmap refreshed after each land; never pushes |
| `/esq:autopilot <plan> [n] [park]` | Build remaining phases sequentially, one worker per phase; `n` caps the phases run; `park` is `/esq:advance`'s unattended mode: a gate is printed and the run stops instead of asking; run directly, its first lines warn when a command would stop on a permission prompt, with the rules to paste | Code and execution logs |
| `/esq:converge <plan-or-fixes-brief> [park]` | Run review → fix, then plan → build → review any 🟡 left, or resume an existing brief (a `/esq:check` brief: fix, then the review it never had); `park` is `/esq:advance`'s unattended mode: a gate is printed and the run stops instead of asking; run directly, its first lines warn when a command would stop on a permission prompt, with the rules to paste | Readiness report, and a lesson for a 🟡 its corrective round closed whose contrast recurs; no merge |
| `/esq:epic [new title-or-slug]` | Group a theme spanning several plans and backlog items | `docs/epics/<slug>.md` |
| `/esq:worktree [name-or-action]` | Create, list, remove or merge linked worktrees; a merge renumbers a backlog ID both sides minted on the incoming branch | Separate working directories and reserved backlog ID blocks |
| `/esq:status` | Orient without changing anything | Plan, backlog, pending briefs, roadmap, whether the spec and architecture still describe the code (the verdict `/esq:land` uses), in a project with `docs/RELEASES.md` one fact line per app store (live, in review, batch, owed checks), and next action — `/esq:advance` when `docs/` holds imported specs esq has not adopted and no plan is under way |
| `/esq:harvest` | Recover decisions from the code, history and discussion; adopt a folder of imported specs in one pass | `docs/DECISIONS.md`, and in a project that ships to an app store, the offer to start `docs/RELEASES.md` in the same question round; for imported specs, also an overview, the contradictions settled in one question round, and a backlog row per module and per blocking gate |
| `/esq:spec` | Describe the product's live features and business rules | `docs/SPEC.md`, free of dated history comments; what a refresh changed goes in its commit message |
| `/esq:arch` | Refresh architecture and project instructions from the code | `CLAUDE.md`, project skills and `docs/ARCHITECTURE.md` |
| `/esq:ideas [focus] [features\|adjust\|content\|container]`, `/esq:ideas capture <n,…>` | Propose grounded ideas, user value first: new features, adjustments, content and container (architecture, structure, surfaces) | A ranked slate you pick from in one question; picked ideas become backlog rows with a suggested priority, the rest kept for a later `capture`; with `ESQ_CODEX=on`, a blind Codex slate (the focus sent out, ≤15 min background, waited for) joins the pool before the cut |
| `/esq:promise [page-or-feature] [--sense \| --copy] [--all]` | Check that what the product promises works in the running app; sweep it for UX nonsense; write or improve page copy | `docs/PROMISES.md` verdicts with evidence and a backlog row per promise that does not hold, per defect seen on the way and for the part of the ask it cannot judge; `--sense` backlog rows; `--copy` a before/after page, then approved copy committed page by page |
| `/esq:ui [screen-problem-spec-or-B-NNN] [--greenfield <brief-or-copy>]` | Inspect an existing interface (the journeys through a screen and every screen a change reaches, sliced when large, or a spec document of several journeys) or one screen a user misread, or explore one before implementation, checking how established products serve the user's job and, when the choice of look is yours, how their own pages do this screen today, and naming what a first-timer must learn that they do not ask | A rendered recommended direction across the screens it changes (two in `--greenfield`, or when the choice is yours), each drawn from a territory of the product's own domain (its documents, tools, materials, places) and, when the choice of look is yours (not for a fix that keeps the look), from references outside software it finds and cites itself (up to 3 captures, within 16 in all), developed from a sketch sheet of 4–6 takes it shows you that differ in composition and in what leads, never in colour alone, a screen that shows the product (a landing page, an onboarding step) drawing it from the product's real screens, never an invented one, each direction's palette, wording, type and layout written down and revised wherever any similar product would land on the same, never asking you for inspiration, a departure from the norm asked beside it, never decided, live, animated and walkable, built against the UI craft and accessibility expertise modules plus, read by section, any other module the subject calls for (a phone app's brief reaches the mobile ones), gated on contrast, focus, target size, phone width, reduced motion and states, component states, control contrast and accessible names, a comparison page, each direction's HTML source committed beside a planning brief whose `**Expertise:**` line names those other modules (an enriched grill brief keeps its line and only adds); each next slice filed as a backlog row holding its share of the mandate (the source, not the page, is what `/esq:build` builds from); backlog rows for the defects outside the work |

In every example, use the actual paths the previous command reported. `review` and
`check` need an explicit target and ask for one when it is missing.

## Command reference

What `/esq:advance` runs for you, and every command you can run yourself.

### Starting a new project

An empty repository and a brief from your product owner is enough. You never pick
between `harvest`, `roadmap`, `grill` and `ui`: `/esq:advance` takes the brief and
chooses the path itself.

1. **Once per machine, write down your stack.** Your runtime, data store, auth,
   hosting, conventions, and the repository that shows how, go in
   `~/.config/esq/stack.md` (see *Reference stack*). Without it, esq picks the
   technology itself or asks you; with it, the first plan scaffolds your stack and
   never asks about a choice the file covers.
2. **Create the repository and commit the brief:**

   ```text
   git init my-product && cd my-product
   mkdir docs && cp ~/Downloads/brief.md docs/
   git add docs && git commit -m "docs: product brief"
   ```

3. **Run one command:**

   ```text
   /esq:advance docs/brief.md
   ```

   It adopts the brief (`/esq:harvest`: an overview, one round of questions on the
   contradictions and gates that block the first slice, one backlog row per module),
   derives the roadmap (`/esq:roadmap plan`, user value first), then works its `Now`
   entries, then its `Next` ones. A module that needs your intent gets a grill in the same session, followed by
   two rendered design directions (`/esq:ui --greenfield`) to pick from before any
   screen is coded; a brief whose screens were never rendered is rendered before it is
   planned, even in a later run. Each plan it writes is built, reviewed and merged
   locally; the first one lays down the skeleton your stack names.
4. **After the first merge, run `/esq:arch` and `/esq:spec`.** They write `CLAUDE.md`,
   `docs/ARCHITECTURE.md` and `docs/SPEC.md` from the code that now exists. Before
   that there is nothing for them to read.

From then on, `/esq:advance` again works the roadmap's `Now` entries, then its `Next` ones. A brief split over
several files works the same way: put them all in `docs/` and run `/esq:advance`.

### Your first feature

Run these in your project, clearing context between steps. Use the plan path that
`plan` reports:

```text
/esq:plan add CSV export to the invoices screen
/clear
/esq:build docs/plans/<date>-invoice-export.md
```

`plan` reads the codebase, writes a plan with verifiable phases and commits it on a
new branch. Before committing, it tries each check against the repository: test
commands are listed without being run, and every file a removal check would still
find is assigned to a phase or excluded by name, so `build` does not discover it
mid-run. It inherits a brief's `**Norm:**` (or checks it the same way when there is no
brief) and plans the norm-following shape first. `build` implements **one** phase, runs its verification and records
what it proved. Repeat `build` for the remaining phases, or hand them all to
`/esq:autopilot <plan>`.

Then review and land:

```text
/clear
/esq:review docs/plans/<date>-invoice-export.md
/clear
/esq:land docs/plans/<date>-invoice-export.md
```

`review` checks both that the goal was delivered and that the code is sound; a
walk through the app counts as proof only when it starts where you do (signed in,
your existing data, the link you actually click). It also reads what you will see as
someone who never saw the brief: a departure from the `**Norm:**` that you did not choose
comes back to you as a decision. If what was built feels off ("weird", "why two?"), say so
to `review`, `build` or `land`: each reopens the premise first (your job, how the reference
products serve it, whether the shipped shape departs), never answering with how well the
build matched its plan.
`land` confirms the whole branch is ready, then merges it locally into the branch
the plan started from. Run it from any branch: with nothing uncommitted, it switches
to the plan's branch itself.

### More commands

**Not sure what to build yet?** Start with `/esq:grill <idea>`. It questions you
until the scope is clear and writes a brief that `plan` picks up. Before its first question it
reads the expertise modules your idea calls for, chosen by what it sets out to do even when
your code holds nothing of that domain yet, says in one line which it read and which it left
aside, and records them in the brief so the plan inherits them (see *Expertise*). Asking for it in
the conversation ("grill B-12") is enough: Claude starts it for you. For a product with
no UI yet, it suggests `/esq:ui --greenfield` to put rendered design directions on
screen before any code; when the brief adds or moves controls on screens that exist,
it suggests `/esq:ui` on them first, phone width included. For anything you will see (a
screen, a flow, a file you download), it first checks how two or three established
products serve the same job, with at most 3 searches phrased on your job, and records them
in the brief as its `**Norm:**`. Following that norm is decided for you; it asks you only
when it proposes to depart from it, with the cost to you beside the proposal. What the code
does today is weighed as a cost, never as the reason for a shape, and a reported failure
gets the fix for the failure, not a redesign: anything more is listed out of scope, and
`plan` files it as backlog rows.

**Out of ideas?** `/esq:ideas` reads what the product already is (the spec, its screens
and routes, the backlog, the decisions, where the history churns) and proposes a short
slate, user value first: new end-user features, then adjustments to what exists, then
content (copy, templates, onboarding, the defaults people start from), then container
(architecture, structure, the surfaces it lives on), each judged by the user value it
unlocks. Every idea names what it was read from, who gets what, its size and the command
that takes it further; nothing generic, nothing already in the backlog or decided against.
Narrow it with a focus (`/esq:ideas invoicing`) or an axis (`features`, `adjust`,
`content`, `container`). You pick in one question; what you pick becomes backlog rows
with a suggested priority, and the rest stays in a slate you can capture from later
(`/esq:ideas capture 4,7`) without generating again. It writes no code and no plan.

**An interface that works but looks dull?** `/esq:ui` (or `/esq:ui <screen>`) never reads
one page alone. It covers a slice: the journeys through the screen, and the screens a
change there would reach through a shared component, layout or token. It walks those
journeys end to end in the running app (steps, dead ends, labels that disagree, input lost
on back), noting what a first-time person must learn there, and checks current practice, starting from the dated UI craft and accessibility
modules and any other module its subject calls for (see *Expertise*) and searching only what they leave open; it also checks how established products serve your
job, and judges the walk against that norm. When the direction is your call it opens those
products' own pages for this screen and reads what they share today (what leads, how the product
is shown, the order of the sections): the class sets what the screen does, the territory what it
feels like, and each direction says where it follows that pattern and where it leaves it. A screen
that shows your product (a landing or pricing page, an onboarding step) draws it from the
product's real screens, with their real labels, fields and steps, and claims only what the spec
holds. Each direction comes from a
territory of your product's own domain (the trade's documents, tools, materials, places and printed
matter), not from the reference apps everyone looks at; when the direction is your call it also
finds references outside software itself and cites each with its URL and the date it checked it.
When the choice is yours it first explores a sketch sheet (4–6 quick takes on the centre screen,
one per territory at least, differing in composition and in what leads rather than in colour alone,
each drawing what it shows of the product), develops the two strongest and shows you the whole sheet with why
those two were kept; up to 3 of its captures go to references, the class's pages included, within
16 captures in all. Before building a direction it writes down its palette, the job of each
typeface and a sketch of the layout, and reworks any part the same request for any similar product
would also produce, its section order included, and its wording against `esq:copy-and-claims`. It never
asks you for inspiration.
Then it renders the directions across every screen
they change, linked so you walk the journey, on a comparison page at the width people use
it. Hand it a spec document (`/esq:ui docs/<spec>.md`) or a long mandate and it reads the
whole thing. A surface too big for one run (more than 3 journeys or 6 screens) is cut into
slices, value first. Each next slice is filed as a backlog row carrying the mandate's
requirements for its journeys, so `/esq:ui B-NNN` (or `/esq:work`) picks it up and nothing
is lost between runs. A screen the mandate asks for that the app does not have yet is
rendered inside today's shell from the mandate's own content. A real defect it
finds outside the work is filed as a backlog row, committed with the brief before it asks
you anything. A direction answers what the screen should feel like, not just
the defects it counted: each carries its own signature and motion, built live on the page
so you play the hover, the press and the transitions before choosing. On a landing page (its hero included), a feature page or a pricing page,
each feature the page claims is rendered working (its real screen going from input to result),
not as a still screenshot. It may break the
app's own visual rules where only habit set them, and it ships only after it passes
contrast, focus, 44 px targets (48 px when shipping Android), phone width (every control it
adds or moves on a screen with a phone layout is captured at ~390 px), reduced motion,
its empty, loading and error states, and each control's states, contrast and name, read by
one bundled script that drives its own headless Chrome, so no run writes those checks again.
Contrast is WCAG AA, the floors 2.1 and 2.2 share: 4.5:1 for text, 3:1 for large text, control
boundaries, icons and focus. `/esq:build` holds the screens it builds to the same floors, computed
from the tokens before each commit and read again by that script on every screen it can reach
without signing in; `/esq:plan` writes them into each UI task as numbers, and `/esq:review` flags
a pair under them. Each direction's own HTML (no embedded screenshots, one section per screen)
is committed beside the brief, and that is what `/esq:build` reads when it builds the screen,
so a mockup is never too big to read.

**A screen someone misread?** `/esq:ui B-NNN` (or a sentence saying what went wrong)
captures the screen as they met it, along with the screens of its journey and the ones
its fix would also change. It renders the fix where it lands (two directions when the
choice is yours) on a comparison page, and writes the brief `plan` picks up. When the fix
keeps the app's look (something cut, hidden or misread), it skips the outside references
and the sketch sheet: the two directions are the two answers to the problem, held to the
same live read, states and gate. When it is a reported failure, the fix stays in the app's
existing craft. `/esq:work` routes such an item there itself.

**Does the product do what it says?** `/esq:promise` collects every promise the product
makes: the marketing site, pricing, onboarding and `docs/SPEC.md`. It walks each one in the
running app as the person it was made to would, and gives it a verdict with its evidence:
kept, partial, broken, absent, unverifiable here, or not testable at all ("the best").
Verdicts live in `docs/PROMISES.md`, so a re-run walks only what is not already proven
(`--all` re-proves everything). Each promise that does not hold becomes a backlog row
naming both remedies, make the product do it or change the words, for you to pick, and
what else it affects. A defect seen on the way is filed too, and the part of your ask no
promise can judge ("is the UX a pleasure?") is filed as one idea holding the `/esq:ui`
invocations that judge it. The report ends with one `/esq:roadmap` invocation that places
everything filed. It never writes to a production instance.
`/esq:promise --sense` sweeps the screens for what makes no sense: a button that does
nothing, a count that disagrees with its list, "Cancel" that saves, a field asked for and
never used, work lost on back. Each finding is filed with the step that shows it.
`/esq:promise --copy [page]` writes or improves a site's page copy, claiming only what was
proven, in the product's voice and its own names for things, checked to fit at phone
width. It shows each page before and after; what you approve is written into the source,
one commit per page.

**Small change?** `/esq:work fix the typo in the sign-in error` records the item,
sizes it, and — when it is truly small — reads the expertise covering the file it is about
to change (at most two modules, by section, named in its report), then makes the change,
verifies it and commits, with no plan. Anything that needs a plan, a grill or a screen direction hands on to
`/esq:advance B-NNN`, which takes it the rest of the way to a local merge (several IDs
in one call are walked in the order given). A real run:

```text
✔  work — B-078 · ⚠️ debt [med?] · verdict: inline · done · 59s

  ✔ reads as    The only head pipeline left under pipefail was an unused function in scripts/worktree.sh.
  ✔ sizing      One file, four lines deleted, no design choice.
  ✔ applied     ccff966               removed the unused main_worktree()
  ✔ verified    bash -n passes, no references left, ./scripts/audit.sh clean (7 checks)
  ✔ closed      B-078 → Done
  ○ if you disagree  keep the function and rewrite it without head, if you plan to call it soon

→ Next: /esq:work
```

**New to a codebase?** `/esq:status` orients you without changing anything.
`/esq:spec`, `/esq:arch` and `/esq:harvest` write a product spec, an architecture
map and a decision record on demand; none is a required setup step. Imported a folder of
specs written elsewhere into `docs/`? `/esq:advance` hands it to `/esq:harvest`, which reads it once, prints what you are building
and the contradictions it found, asks one round of questions, and turns it into decisions and one
backlog row per module; `/esq:advance` then orders them and works the top. Run alone,
`/esq:harvest` does the same adoption and stops there.

## Expertise

Besides its commands, esq ships **expertise modules**: generic, dated knowledge about a
domain where a first attempt is expensive to get wrong (store review, payments, a
Capacitor app's Android shell, accessibility). Nothing needs installing or configuring,
and you never name one: esq chooses them for you.

**How a module is chosen: the subject of the work first, then paths and stack as the
net.** When a command designs work (`/esq:grill`, `/esq:plan`, `/esq:ui`, and `/esq:work`
before a small change it makes on the spot), it reads the catalog with what each module
covers and picks the ones your request is about, in whatever language you wrote it. Ask
for a phone app on a project with nothing mobile yet, and the mobile and store modules are
read before the first question or the first phase, although no file of yours points at
them. Beside that choice, each module declares the paths it covers (`**Paths:**`) and the
npm packages that show a project uses its domain (`**Stack:**`), so a module your files or
your dependencies touch is read too, even when the request did not mention it. Each
command says in one line which modules it read and which it left aside.

**When it is read: at conception, at each phase, at review.** A grill or `/esq:ui` writes
its choice once in the brief, as an `**Expertise:**` line (`none` when nothing applies).
`/esq:plan` inherits that line rather than choosing again, and writes each module into the
`**Expertise:**` item of the phase it bears on, together with any module the work needs
that no path shows (`esq:store-review` for a phase that submits a build). `/esq:build` reads
what its phase names plus what its files touch, and `/esq:review` what the change touches or
its plan names. `/esq:ui` always reads the UI modules (`esq:visual-craft`,
`esq:motion-and-states`, `esq:accessibility`), since they are its whole domain, and
`/esq:review security` always reads `esq:web-security`, plus each security module your stack
or code shows. Ids written as `esq:<name>` in older plans still resolve.

**What it costs: nothing per session.** A command that designs work reads the described
catalog once (about 20 KB, some 5,000 tokens), then only the sections that bear on what it
is about to decide, from at most five modules and 32 KB of sections. A small fix done on the
spot reads at most two. A module nobody chose is never read, however large the catalog grows.

**Why modules are files, not skills.** A skill's description is paid in every session of
every project, and the skill listing is capped and already truncated: thirty modules
registered as skills would cost each session about 2,900 tokens and still leave the
choice to a line nobody sees. As plain files under `plugin/expertise/`, a module has no
slash command, costs nothing until a command reads it, and what was read is written down in
the brief, the plan and each report line.

**The CLI behind it.** `esq expertise match <path…>` answers which modules a set of paths
touches, each with its file; `esq expertise match --all` answers every module, with the
packages your root and tracked `package.json` files declare that match it (only dependency
names are read, never through `node_modules`), and `--all --describe` adds what each module
covers. `esq expertise outline <esq:name>…` answers the numbered sections of the modules
chosen, with their size and age, never their text. `esq expertise read <esq:name> [<id>…]`
answers the sections of one module by number (0 is its preamble: date, paths and
precedence), and the whole module when you name none.

**Each session hears about its own stack only.** When a session starts (and again after
`/clear` or a compaction), a hook reads the dependency names in those same `package.json`
files and adds one short note to the session: where the modules live, one line per module
the stack uses (`payments-stripe.md` for a project depending on `stripe`), and that
`esq expertise match --all --describe` lists the rest with what each covers. A project whose stack uses none, or that has no
`package.json`, gets the fixed pointer alone, and adding modules to the catalog leaves that
note unchanged. Only npm manifests are read today. When `docs/` holds at least three Markdown
files (20 KB) esq does not own and no esq decision registry, the note opens with one more line:
how many and how large, and that `/esq:advance` adopts them.

- **A project skill wins.** Where your project carries its own skill on the same topic
  and the two disagree, Claude follows the project's.
- **Facts are dated.** Each module opens with an `**As of:**` date and the paths it
  covers. When a run finds the date more than 180 days old, it says so in one line
  before relying on a deadline, and keeps going. An old or unreadable module never stops a run.
  `/esq:ui` inherits a fresh module's dated facts instead of searching the web for them again,
  and spends its searches only on what the modules leave open.

| Module | Covers |
|---|---|
| `esq:accessibility` | WCAG 2.2 AA in practice: one global focus outline, focus not obscured, dialogs that trap and restore focus, contrast as token pairs, 24×24 px targets (44 px, or 48 px when shipping Android), errors and live regions, reduced motion switched on rather than off, forced colours, `lang` |
| `esq:auth-sessions` | Sign-in and sessions: cookie flags and `__Host-`, CSRF by method and origin (login included), rotation on login and privilege change, server-side revocation and cached-session delay, better-auth defaults, one-time codes that die after five guesses, native OAuth with PKCE and verified ID tokens, bearer tokens whose algorithm and key are pinned, API keys hashed and scoped and self-registered OAuth clients held to consent, account deletion that ends sessions and grants |
| `esq:background-jobs` | Jobs that run twice, fail and restart without harm: idempotent handlers, job ids that dedupe enqueueing, bounded retries with exponential backoff and jitter, failed jobs someone sees, graceful shutdown, Redis `noeviction`, one schedule across instances |
| `esq:capacitor-android` | A Capacitor app's Android shell: build origins, `versionCode`, API levels, `cap sync` output, the WebView origin and its cookies, App Links, signing, backup rules, insets |
| `esq:capacitor-ios` | A Capacitor app's iOS target: toolchain and CI without a Mac, signing, lifecycle and session survival, push (APNs vs FCM), privacy manifests, export compliance |
| `esq:charts-and-dashboards` | Number screens read at first glance: the question picks the chart (sorted bars from zero, a line for a trend, a pie only for two or three parts) or a sentence or a table, direct labels and at most six series, a dashboard that leads with its one figure, its comparison and its period instead of the hero-metric template, series colours fixed across themes, colour-vision safe and never the only cue, loading, empty, partial-period and failed charts each drawn, values on tap at 360 px, and a text summary and data table for every chart |
| `esq:copy-and-claims` | The words a product says: each page's job and what it states first (home, pricing, about, feature), claims that are specific, true today and traceable, a reassurance made once on the page whose job it is instead of on every page, what the reader gets rather than what the business stresses, front-loaded headings and cut introductions, action labels, errors and empty states, one voice in each language, and the signs of text nobody wrote (threes, em dashes, hype words, formula headlines) |
| `esq:dates-and-timezones` | Instants and local days: UTC instants and dates stored as dates, `new Date('YYYY-MM-DD')` as UTC, the owner's zone as a required parameter, link-tolerant zone validation, DST gaps and overlaps, Temporal's support and fallback, tests pinning clock and zone |
| `esq:dependency-security` | Packages that cannot hurt you: an advisory read against the installed range and the function the app calls, same-day or routine decided by exposure and exploitation (a CI tool holding secrets counts), a committed lockfile and frozen installs, a minimum release age (pnpm, npm, Renovate, Dependabot cooldown), install scripts only from an allow-list, transitive fixes through the parent or a scoped override, typosquats, AI-invented names and abandoned packages refused |
| `esq:deploy-vps` | Deploying to a VPS with nothing dropped: pm2 cluster `reload` with `wait_ready` (or systemd in turn), closing the server on `SIGINT`/`SIGTERM`, nginx forwarded headers and one trusted hop, upstream keepalive, body size and timeouts, Cloudflare Full (strict), the visitor IP restored from `CF-Connecting-IP`, the origin firewalled, no cached authenticated page, idempotent Ansible with Vault, build → migrate → reload → check → rollback |
| `esq:credits-and-abuse` | What the product gives away without being paid: one-time grants under a unique constraint, referrals paid on a costly action, credits as a ledger of signed entries, refunds only for failures the server caused and capped, estimates that do no billable work, free allowances tied to something scarcer than an account, and free public publishing capped and kept unindexed until the account has a history |
| `esq:design-system` | Design tokens and the theme: semantic tokens over fixed shades, family roles, shadcn's `accent` and Tailwind 4's `@theme`, recorded exemptions, a theme known before first paint, twin token files, self-hosted fonts |
| `esq:forms-and-failures` | Forms and failure states: every request ends in something visible, double submits, input kept after a failure, unsaved changes, server field errors on their fields, paste never blocked, 16 px fields on phones, view state in the URL, loading/error/empty/offline states, option sorting |
| `esq:i18n-fr-en` | French/English for a Québec product: keys never literals, both locales in one commit with a parity check, the recipient's language in jobs and emails, Québec French and OQLF typography, `fr-CA` formats through `Intl`, plurals, Charter s. 52.1 |
| `esq:landing-seo` | A public site found, shared and fast: Core Web Vitals from field data with INP, images that reserve their space and a non-lazy hero, per-page title, description and absolute canonical, Open Graph's four tags and a 1200×630 card, staging kept out by `X-Robots-Tag` rather than `robots.txt`, a sitemap of canonical URLs, reciprocal `hreflang` with `x-default`, JSON-LD that matches the page, Astro's `<Image />` and `@astrojs/sitemap` |
| `esq:llm-features` | Features that call a paid model: one server-side gate holding the key, spend reserved at the worst case under one lock before the call, limits counting admitted attempts, one call in flight per tenant, SDK retries off for long generations, structured output validated again with server-side bounds for keywords the provider ignores, a cache-friendly prompt layout checked in `usage`, refusals and `max_tokens` stops as visible states, no model text kept by default, long calls behind a `202` and a polled draft, and prompt changes proved by one hand-run call, never by a test that spends money |
| `esq:mobile-security` | A Capacitor app on the device: no secret in the APK or IPA and only provider-restricted publishable keys, tokens in the Keychain or Keystore through a secure-storage plugin and cleared on first launch after a reinstall, deep links as untrusted input routed through an allow-list, tokens only over verified App Links and Universal Links, `allowNavigation` empty or exact with every other URL in the system browser, no cleartext or debuggable WebView in a release, pinning as a decision with a backup pin and an expiry, and a release artefact grepped for secrets |
| `esq:motion-and-states` | Motion and controls that answer: on a landing, feature or pricing page and in its hero, each claimed feature shown working as a short demonstration sequence of the real screen; whether a motion earns its place by how often it runs, durations by element as tokens, ease-out and never ease-in, nothing scaled from zero, transitions for what flips quickly, springs through `linear()`, the native primitives with dated support (`@starting-style`, view transitions, scroll-driven animations, Popover, anchor positioning, container queries, `:has()`), when a motion library earns its place, the component state matrix, safe areas, `dvh`/`svh`, the virtual keyboard, coarse pointers, bottom nav and sheets, haptics on the main action, sticky bars under 12% of the screen and no modal on load |
| `esq:navigation-and-history` | Navigation that keeps your place: Back lands on the same item at the same spot (router scroll restoration, the list served from cache so it has its height, an anchor on the item after a reload or a delete), focus on the new screen's heading and back on the opening link, each phone tab's own history and a re-tap to its root, platform Back that closes the topmost sheet first, a Capacitor `backButton` that exits only at the root, and redirects that never trap Back |
| `esq:observability` | Errors you can read and an app you know is up: the SDK initialised first, Bugsink as a self-hosted Sentry-compatible target, sourcemaps uploaded per release and never served, a deliberate production error as the check, `release` and `environment` set, `sendDefaultPii`/`dataCollection` and `beforeSend`, unhandled rejections reported before exit, a Capacitor app's web and native layers, a health endpoint with an outside uptime check, alerts someone reads |
| `esq:payments-stripe` | Stripe where a mistake costs money: signatures on the raw body, events handled once by id and in any order, test vs live secrets, granting on the webhook (async payments included), refunds and disputes, GST/HST and QST registration and what Stripe Tax does not watch |
| `esq:pwa-and-push` | A PWA that updates and push that keeps arriving: the waiting worker and an update prompt, `skipWaiting()` only from the user's reload, the worker script uncached and scoped where it lives, network-first HTML and no cached authenticated API, the install criteria, permission from a tap (iOS web push only from the Home Screen), one VAPID pair per environment and `userVisibleOnly`, tokens pruned on 404/410 or `UNREGISTERED`, FCM through HTTP v1 |
| `esq:prisma-postgres` | Schema changes and writes that lose nothing: expand then contract, `migrate dev` vs `deploy` (Prisma 7, with Prisma 8 noted), indexes on foreign keys and filters, `CREATE INDEX CONCURRENTLY` and `lock_timeout`, unique constraints over check-then-insert, short transactions and their timeout, isolation, pool size × instances |
| `esq:privacy-loi25` | Québec's Law 25 (P-39.1) and PIPEDA as engineering, never legal advice: a named person in charge, an assessment before a new system or a provider outside Québec, consent per purpose, private by default, retention then destruction or anonymisation, an incident register and notices, access and portability within 30 days |
| `esq:store-releases` | Play and App Store state kept straight: the owner decides when to cut, one version across stores from one commit, notes per store and listing language from that store's live version (Play's 500 characters per language tag, the App Store's 4000 per localization), never a submission over a pending review, managed publishing and manual release as approved-not-live, checks owed on a store-signed build |
| `esq:store-review` | What Google Play and App Store reviewers check, and the Console and App Store Connect forms that block a build or a review |
| `esq:testing-pitfalls` | Tests that can fail: break the code once to see red, assert what the caller observes, mocks only at boundaries you do not own and restored after each test, no shared state or order, a real PostgreSQL for queries and migrations, end-to-end waits on a state never a duration, flaky tests as findings, small reviewed snapshots |
| `esq:transactional-email` | Mail that reaches the inbox and links a scanner cannot spend: SPF, DKIM and DMARC aligned (RFC 9989), SPF under ten lookups, a sending subdomain with transactional apart from marketing, Gmail and Yahoo bulk-sender rules (one-click unsubscribe, spam rate under 0.3 %), bounce and complaint suppression, single-use hashed short-lived tokens confirmed by `POST`, a text part and dark-mode-safe HTML, CASL s. 6(6) |
| `esq:uploads-and-media` | Files the server decodes: the type from the bytes against an allow-list, only the loaders the product needs (sharp `block`/`unblock`), pixel and size limits before decoding, SVG never trusted or served inline, ffmpeg held to local files and allowed containers so a playlist named `.mp4` connects nowhere, decoding in a limited worker, patched decoders, user content on a separate domain with `nosniff`, per-account upload quotas |
| `esq:visual-craft` | The look of a screen: ambition set by what the screen is for (operate, persuade, read), a font pairing with a job each, one scale that stays zoomable, no fixed height on text, hierarchy by weight and colour, variable fonts, `oklch` ramps, tints through `color-mix(in oklab)` and tinted neutrals, one accent's budget, a designed dark theme, one way to separate surfaces, density and rhythm, the parts the browser draws (native controls, selection, caret, scrollbars, tabular numbers), one icon family, territories drawn from the product's domain and how to turn one into moves without pastiche, the generic "AI look" defaults as signs with their fixes, and the five whole looks a model reaches for when nobody chose, where references come from outside software, and dated reference products per app class as the convergent baseline |
| `esq:web-security` | The server trusts nothing from the client: the OWASP Top 10:2025, schema validation at the boundary, parameterised queries and NoSQL operators coerced away, authorization per object (IDOR), admin access on the handler rather than the path string, SSRF checked after resolution with one URL parse and bounded fetches (an AI agent's included), signed third-party webhooks, authenticated and capped WebSockets without log floods, CORS with credentials on exact origins, CSP, rate limits per account and IP and capped public listings, secrets out of the bundle and the logs |

## How it works

esquisse is a plugin, not a service or a database. **The model handles judgment:**
which problem matters, what experience to design, how to implement it, what a test
proves and when a decision belongs to you. **A small local CLI handles the
repeatable facts:** parsing records, assigning IDs, checking branch and
verification state, and merging safely.

| Piece | Where | Responsibility |
|---|---|---|
| Skills | `plugin/skills/<name>/SKILL.md` | The `/esq:*` commands: understand the goal, make design and scope judgments, decide when your authority is needed |
| Expertise | `plugin/expertise/<name>.md` | Dated domain knowledge the esq flows read when the subject of the work, a phase's files, its plan or the project's stack call for it; not registered as skills, so a module costs a session nothing until it is read |
| CLI | `plugin/bin/esq` and `plugin/lib/` | Parse plans and ledgers, assign IDs, check branches and review coverage, pin what a whole-repository security audit reads (`esq review audit-scope`: the `HEAD` it audits, the uncommitted paths it must not read from disk, and the backlog rows naming what an earlier audit did not reach), hand an opted-in Codex review its delta (`esq review adversary-diff <base> <head>`: the range's diff without fixtures, snapshots, lockfiles, generated output or historical docs, its size in bytes and whether it fits its cap, written under the git dir), keep verification evidence, perform safe local merges, keep the lessons ledger (`esq lessons add` refuses an entry whose evidence does not resolve; `esq lessons match` returns at most six cues for the files in hand, and the build preflight and review scope carry them without an extra call; `esq lessons show` opens one), match paths and the project's stack to expertise modules (`esq expertise match` returns each module those paths touch with its file and age, never its text, `--all` every module with the npm packages that show it in use, and the build preflight carries the matches plus the ids the phase names), map the specs a user imported into `docs/` (`esq intake inventory`: the files esq does not own, their headings, the codes they define and cite, the links that do not resolve, and whether an intake is pending), return your reference stack (`esq stack`: the text of the file described under *Reference stack*, read-only), keep the store-release ledger where a project has one (`esq release init|import|record` write `docs/RELEASES.md` and refuse an illegal transition, a submission over a pending review on that store, a version below the store's highest or one already built at another commit; `esq release status [--at <commit>] [--merge <commit>]` answers per store what is live, in review and held, the batch since its live commit and the checks owed, as facts with no verdict; `esq release notes-check <file>` refuses a cut's notes on a missing or non-native locale, Play's 500 or the App Store's 4000 characters, Markdown, HTML or an internal reference; `esq release bump <version>` writes one version for every store; `esq release owe <plan> <n>` and `esq release settle <S-id> --observed <text>` keep the `(store)` checks owed on the next build; nothing in it runs a build or says when to cut), say before an unattended walk whether it will stop on a permission prompt (`esq permissions check [<plan>…]`: the session's permission mode, every command the walk and the named plans' `(auto)` steps will run with whether your settings rules cover it, and the exact allow rules that would let it run alone; read-only) and, on your pick, write those rules (`esq permissions allow [<plan>…]`: merges exactly them into `.claude/settings.local.json`, keeping every entry, and refuses a malformed or git-tracked file), and read the spec and architecture by section (`esq projection outline` gives the heading tree, what each section costs, the projection's freshness and which given files changed since it was mined; `esq projection read` returns only the chosen sections, history comments stripped). It answers structured questions; it makes no product choices |
| Project records | `docs/` in your project, and Git | Keep plans, decisions, committed work and the execution log available to the next session |
| Hooks | `plugin/hooks/hooks.json` and `plugin/scripts/` | Six handlers on six events: name the expertise a session's stack uses when it starts, and say when `docs/` holds imported specs esq has not adopted, protect the installed plugin, note the session's permission mode just before `esq permissions` runs (the mode and a timestamp, under the git dir, nothing else), validate changed records when a session stops, and keep optional local usage counters |

Skills pre-approve exactly one tool: the plugin's own CLI (`Bash(esq *)`), so
bookkeeping never waits on a permission prompt. Every other tool stays under your
permission settings. Before a walk goes unattended, `/esq:advance` checks whether
the commands it will run (esq's own `git` steps, `node`, file edits, and each
carried plan's `(auto)` checks) are allowed in the session's permission mode. When
some would ask, its one question round offers three choices: **Write the rules**
adds exactly the listed allow rules to `.claude/settings.local.json` (every
existing entry kept, effective at once, the file kept out of git; offered only
when there is a rule to write, and a command your own ask rule holds still asks,
since an ask rule wins over allow), **Run anyway**
lets the walk wait at the first prompt, and **Stop** lets you switch to auto mode
and re-run. It writes that file only on your pick, never `~/.claude/` nor the
committed `.claude/settings.json`. Plans the walk writes overnight are not read
before they exist. `/esq:autopilot` and `/esq:converge` run directly print the
same warning and the block to paste, and ask nothing.

### What lands in your repository

| File | Role |
|---|---|
| `docs/plans/*.brief.md` | Scope and review findings passed between commands |
| `docs/plans/*.md` | Goal, phases, verification and the execution log |
| `docs/BACKLOG.md` | Tasks with permanent `B-NNN` IDs, each with its type, concern and layer |
| `docs/DECISIONS.md` | Decisions and the authority behind each one |
| `docs/LESSONS.md` | Lessons from closed defects and verified repo facts, each tied to its evidence and the paths it is about |
| `docs/RELEASES.md` | Only in a project that ships to an app store: what each store has live, in review and held, and the checks owed on the next store build, written by `esq release` alone |
| `docs/releases/<version>.md` | The paste-ready notes of one store build, per store and listing language |
| `docs/ROADMAP.md` | Your ordering criterion, then ordered `Now`, `Next` and `Later` work with the reason for each position |
| `docs/epics/<slug>.md` | A theme joining several plans and backlog items |
| `docs/SPEC.md` | The live product as users experience it |
| `docs/ARCHITECTURE.md` | Components, boundaries and implementation rules |

Backlog statuses are `Open`, `Planned`, `Needs-decision`, `Done` and `Dropped`.

## Review, fixes and landing

Review covers the original goal as well as the code. Each finding is sorted by who
has to act on it:

| Finding | What happens next |
|---|---|
| 🔴 Needs your decision | You pick one of the options it presents; red comes first. "No preference" lets it take its recommended option |
| 🟢 Mechanical, contained fix | `/esq:fix` applies and verifies it; a red its own change explains (a stale mock, a missed import) is corrected and re-run once before it would escalate |
| 🟡 Substantive change | `/esq:plan` defines the work |
| Clean | The work moves on toward landing |

`/esq:converge <plan>` runs review → fix for you and reports whether the work is
ready; it never merges. Given a `/esq:check` brief, it applies the fixes and then runs
the review no one has run yet, rather than handing it back to you. A 🟡 left over is not a question for you: converge plans it,
builds it phase by phase and reviews it again, within the two-corrective-plan bound
below, and stops only on a decision that is yours. `/esq:check` is an optional, deeper phase-by-phase
reconciliation; it does not count as a review.

Corrections are bounded: a piece of work gets at most two corrective plans. Past
that, safe fixes still go through `fix` → `review` → `land`, and
`fix --accept B-NNN,...` records your decision to leave named findings unfixed — as
`Dropped`, never `Done`, and without skipping verification.

**Landing** checks the whole branch, not just the named plan: plans complete or
explicitly abandoned, findings dealt with, review done, every module the branch
deleted or left unused accounted for, working tree clean (screenshots and design
sources esq left behind are committed, never asked about). It
reuses verification that still holds and runs only what is owed. A red test is
diagnosed on the spot, alone and on the branch's origin: an inherited failure or a
flake lands, only a regression of the branch stops it. A red caused by your local
setup (a flag left on in a gitignored `.env`, a stale server, a cache, a test
database behind the branch's migrations — destructive ones included, since the test
suite owns that data; your local dev database too, after a dump that is its undo) is
fixed by the landing itself and reported with its undo, never handed back to you; only a
secret or a remote database is yours. A check the machine killed for low memory is re-run
once in the foreground after esq's own leftover servers are stopped. A backlog row the
branch only partly delivered is split: the delivered part closes, the rest becomes its own
row for you to triage whenever you like. It then merges
locally, listing once, by hat, the calls build decided for you with how to undo
each; silence is consent. Conflicts that need judgment come back to you with a recovery action.
When the feature needs more than a merge to reach users — a migration, an
environment variable, a restart — the plan's rollout steps are listed in the
landing report under **Rollout**, and the landing runs every step it can itself.
It stops only at a step that is yours — a push, a deploy, an action in your own
accounts, each one action with one result to confirm — and lists all of yours at
once, the push to test first; anything a command can check, it checks itself, and
after a push it reads the deploy's verdict before asking you to look. Once you have
done it, `/esq:land <plan> --from <n>` (or saying
done in the same session) carries on. esquisse never pushes. A plan that lands into
another plan's branch rather than your trunk has shipped nothing yet: the report
says where that parent stands and points at its next step, and the deployment
steps come when the parent lands. In a project that ships to an app store
(`docs/RELEASES.md` exists), the landing adds one fact line, how many changes since
each store's live version now wait for the next build, and records each device check
tagged `(store)` as owed on that build rather than asking you now; a push while a
version is in review carries a warning that it restarts that review. It never
proposes a store build: cutting one is yours, through `/esq:release cut`. When another plan is still in flight — a sibling from
the same roadmap entry first — the landing ends on its next command rather than on
"nothing to run".

**Replacing a screen, an editor or a form** keeps what the old one did unless you
say otherwise. `plan` reads the old code and lists each capability it carried — the
autocomplete, the map picker, the geolocation — as kept or moved (and where), or
dropped. Dropping one is always your call, asked before anything is built, and every
kept one gets a check proving it works on the new surface; `build` walks that list on
the new screen, not just the new flow. `review` names the feature behind every file
the change deleted or left unused and where it lives now — one that lives nowhere comes
to you as a decision — and `land` refuses while any of them is unaccounted for.

**Manual checks** need an actual observation of the stated behavior, and the
build makes it with a browser tool when one is available: a "phone" check runs at a
phone-sized viewport. A native phone behavior (install, push, haptics, camera) never
stops the run: the build prepares the artifact (the APK, the link) and `land` asks you,
once and after the merge, only whether the result is right on your device. In a project
with `docs/RELEASES.md`, `plan` and `build` write such a check on app code as a `(store)`
step instead: it reaches users with the next store build, so `land` records it as owed on
that build and `/esq:release` shows it until you settle it. Any other
step left unobserved pauses the phase; resume with `/esq:build <plan>`, which picks up
from the log and existing commits.

**Reviewing work without a plan:** `/esq:review <full-commit-hash>` or
`<base>..<tip>`. Avoid bare `HEAD` after `/esq:work`: the last commit is then the
backlog update, not the change. A plan-less review ends at its findings; `land`
only operates on planned work.

**Auditing the whole codebase for security:** `/esq:review security`, before you open a
product or whenever you want shipped code read rather than a change. It reads the tree
committed at `HEAD` (uncommitted files are named, never read as evidence), maps its entry
points by group (identity, routes, webhooks, uploads, outbound requests, jobs), checks for
each route, webhook and upload where the user or tenant comes from and whether every object
it touches is scoped to them, and applies `esq:web-security` plus the security modules its
stack or code shows. A defect already in shipped code is a finding, whatever its age. One
fixes brief ranks them, with `file:line`, never a secret's value; `/esq:fix` applies its 🟢
items and hands back `/esq:review <audited commit>..<last fix>`. A run reads at most 250 KB
of source: the groups it did not reach are recorded in the brief's `## Coverage` and in one
backlog row, and the next `/esq:review security` starts from them. A clean, complete audit
writes no brief and reports what it covered. Codex never runs in this mode.

## Backlog, roadmap and epics

- `/esq:backlog <text>` captures an item; `/esq:work` takes one item at a time and,
  with no argument, picks the top of the roadmap.
- `/esq:roadmap plan` orders the open work and records why each item sits where it does.
  Say what leads once — `/esq:roadmap plan security first, then checks, then bugs, features last`
  — and it becomes the roadmap's **lens**: recorded at the top of `docs/ROADMAP.md` with the tiers
  it translates to, reused by every later bare `plan` and shown on every run, until you state
  another. With none, the lens is user and business value first. Each open item carries a
  **concern** (`user`, `security`, `legal`, `checks`, `deps`, `ops`, `internal`) and a **layer**
  (`app`, the product its users run; `infra`, hosting, CI, release and install). `esq backlog add`
  refuses a row without both, or with a type off the five, so every new item is classified when it
  is captured, and creates `docs/BACKLOG.md` when the repository has none; an older item's concern and layer are classified once by the first derive. A tier can name a layer
  (`security+infra:hi`). The CLI sorts the items no roadmap entry
  covers by the lens itself and the model only orders the entries. A derive also brings
  suggested (`?`) priorities into line with the lens; a priority you confirmed is never changed,
  only reported where it disagrees. Above the order, a derive prints how the open items split by
  concern × layer and by type (`esq backlog distribution`, read-only). When more than half of the
  first five items in the queue are known not to serve users and a user item could move up, one line says so and
  proposes the commands that would rebalance it; nothing moves until you run them.
  Bare `/esq:roadmap` refreshes state without reordering, through `esq roadmap refresh`: the CLI
  rewrites each entry's generated facts and moves finished entries to `## Shipped`, and the model
  judges only what it hands back (an older free-text state line to split, an item's acceptance once
  its plan completes). `/esq:roadmap <edit>`
  applies one edit per line (`add`, `X before Y`, `why X: …`) in one run and one commit. A finished plan does
  not close its items by itself: `/esq:sweep` closes one only with evidence of its
  whole outcome.
- `/esq:advance` takes the targets you name, in your order — backlog items (`B-NNN` names
  the item alone), roadmap entries by slug in any horizon, plans by slug or path, mixed
  freely — or, with no argument, the roadmap's `Now` entries, then its `Next` ones; in a project esq has not set
  up, it first adopts the imported specs or the brief you name and derives the roadmap
  (see *Starting a new project*). Items of one roadmap entry share one plan, and a target
  waiting on another target of the run goes after it. An entry covering an epic is worked
  like any other: its listed items and the epic's other open items share one plan, tagged
  with the epic. Its first line states the bound:
  units, items to triage, and the clock time, 8 hours on, after which no new unit starts.
  It triages each open item with one worker and renders at most one UI direction
  (skipped when an item beside it needs a grill, which may settle the screen question).
  Then it asks you, in one sitting, everything only you can settle: grill ambiguous
  items now or later (one grill per unit), which rendered direction to keep, any
  decision triage raised, and, when a command it will run would stop on a permission
  prompt in your session's mode, whether to write the allow rules (see *How it works*
  above), run anyway or stop. A grill you accept runs right there. From then on it asks
  nothing: each unit gets one plan for what is left, and every plan it carries — one it
  wrote, one you named, one already in flight — is built with `/esq:autopilot`,
  reviewed with `/esq:converge` and landed with `/esq:land`, in the same session. A plan
  whose branch another worktree has checked out is left alone and reported. A gate
  later in the run parks its unit, and the run goes on with the others. A stop that
  needs no answer from you (a failed phase, a review that stopped short, a test the
  work broke at landing, a merge it could not reconcile) gets one repair per plan
  before it reaches you. The roadmap is refreshed after every land by
  `esq roadmap refresh`, with no agent spent unless an entry needs a judgment, so an
  entry waiting on the one just landed is taken next and one already shipped is skipped. The
  merge is local and nothing is pushed: publishing stays yours. Anything still waiting
  on you — each parked gate with `/esq:advance <plan>` to resume it, units not started
  before the deadline — is one numbered list under NEEDS YOU, most valuable first, and
  `→ Next` is always its first line.
- `/esq:ideas [focus]` proposes grounded features, adjustments, content and container
  changes, and captures the ones you pick as backlog rows.
- `/esq:epic new <title>` creates a theme; tag work with `epic:<slug>`. An epic only groups and
  reports: its open items are worked by `/esq:advance` (through the roadmap entry that covers it),
  never handed back to you to plan by hand.

## Parallel sessions

Use separate Git worktrees for independent sessions:

```text
/esq:worktree feature-b
/esq:worktree ls
```

Open the reported directory in another terminal. Each tree has its own working
files and its own block of backlog IDs, so two sessions never hand out the same ID.
Merge with `/esq:worktree merge feature-b` from the destination checkout, or use
`land` for planned work. The merge reconciles the backlog and decision records, and
keeps both when two branches each appended new detail sections in the same place; other
conflicts stay ordinary Git conflicts.

## Sessions and models

### Mode discipline

Use a fresh context (`/clear`) between planning, building and reviewing. The skills
write their own files, so Claude Code's plan mode is not needed and can block those
writes.

### Model recommendations

Workers request Opus. `status`, `backlog`, `epic`, `sweep` and `worktree` declare
Sonnet; `autopilot`, `converge` and `advance` use your session's model and request
Opus for their workers. A requested model is not a guarantee: if the host does not
honor it, the worker runs on your session's model.

## Privacy and options

- **Telemetry** is local and optional: counters and validated identifiers only —
  never prompts, responses, tool inputs or source code. Set `ESQ_TELEMETRY=off`
  before starting Claude Code to turn it off. It never blocks or authorizes anything.
- **Hooks** protect the installed plugin from direct edits and, when a session stops
  after changing a record, validate it once. At session start, one reads only the
  dependency names in your `package.json` files to name the expertise your stack uses,
  and the names and sizes of the files under `docs/` plus the first 4 KB of
  `docs/DECISIONS.md`, `docs/BACKLOG.md` and `docs/ROADMAP.md` to tell whether imported specs await `/esq:harvest`: it runs
  nothing from the project, writes nothing, sends nothing anywhere and repeats none of
  your manifest's or documents' content (not even a file name), and on any error it
  stays silent.
  Just before an `esq permissions` call, one writes the session's permission mode and
  a timestamp to `esq/permission-mode.json` under the git dir — no command text, no path,
  no session id — so the reading knows the mode you switched to; it never blocks the call.
- **Codex as a second opinion (opt-in).** With `ESQ_CODEX=on`, `/esq:plan` asks
  the local `codex` CLI for a blind counter-plan and a pre-mortem of the written plan.
  With the same switch, `/esq:ideas` (when generating, never on `capture`) asks Codex, in
  the background and bounded at 15 minutes, for a blind slate of at most 10 grounded ideas;
  those that survive the same cuts as Claude's join the slate, credited to Codex in its
  `## Adversary` section. `/esq:review` asks Codex, in the background and bounded at
  5 minutes (at effort `medium`), for at most 8 defects in the reviewed range; never in
  `/esq:review security`, which would send the whole codebase. Codex is
  sent that range's diff without fixtures, snapshots, lockfiles, generated output or
  historical docs, and nothing above 200 KB; a larger diff is not sent, and the review
  says so in one line. Findings it accepts pass the same bar as Claude's own, and the
  verdicts are recorded in the review's commit. `/esq:grill` asks Codex, in the background
  and bounded at 5 minutes (at effort `medium`), for at most 8 hidden assumptions, edge
  cases or contradictions with the code. What the repository settles becomes a resolved
  decision in the brief, and only a choice that is genuinely yours becomes a question,
  within the usual 4 per round; the verdicts are recorded in the brief's commit. Claude
  judges every answer against the code; none ever blocks the plan, the review or the
  grill. The command's final report shows Codex's count followed by every finding's
  verdict, accepted or rejected, with its one-clause reason. **Opting in sends the goal
  text (for `/esq:ideas`, the focus; for `/esq:review`, the filtered diff; for
  `/esq:grill`, your task text) and whatever the model reads in your repository to OpenAI
  under your own account.** Set it per project in `.claude/settings.json`:

  ```json
  { "env": { "ESQ_CODEX": "on", "ESQ_CODEX_MODEL": "gpt-6-astra", "ESQ_CODEX_EFFORT": "high" } }
  ```

  The model and effort are optional; unset, `~/.codex/config.toml` applies. `/esq:review`
  and `/esq:grill` run Codex at effort `medium` whatever `ESQ_CODEX_EFFORT` says. A call
  still running when Claude's own work is done is waited for, never cut off, within its
  bound: its tokens are already spent. Codex runs in its read-only sandbox. A missing or
  failing CLI costs one `Codex: not run — <reason>` line.

### Reference stack

If you keep repeating the same proven choices across projects (runtime, data store, auth,
hosting, the repository that shows how), write them once in `~/.config/esq/stack.md`
(`$XDG_CONFIG_HOME/esq/stack.md` when that is set, or any path in `ESQ_STACK`). The file lives
outside every repository and is free Markdown; `esq stack` returns its text and parses none of it.
`/esq:plan` and `/esq:grill` then start architecture choices from it and say so in one line
(`Reference stack: <choice> (<path>)`). They depart only for a requirement your project states, and
ask you only when the departure is a major architecture commitment. A plan reads at most 5 files
from a repository the stack names, and only when a choice needs a concrete pattern. Keep the file
short: past 16 KB it is cut at a line. With no file, nothing changes.

```markdown
# Reference stack

- Runtime: Node 22, TypeScript, plain ESM
- Data: one PostgreSQL per app; isolation by tenant column, no row-level security
- Auth: magic-link email sessions; no third-party identity provider
- Hosting: one container on a single VM, Caddy in front
- Example: ~/projects/orchard-ledger shows the layout, the migrations and the auth flow
```

## Contributing

Read [CLAUDE.md](CLAUDE.md) for the project's goals and editing rules, and
[docs/MAINTAINING.md](docs/MAINTAINING.md) for the audit, release and research tools.
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes how the pieces fit.

## License

MIT — see [LICENSE](LICENSE). Contributions and forks welcome.
