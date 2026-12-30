# Commands — full reference

[← back to the README](../../README.md)

## The command table

| Command | Purpose | Main result |
|---|---|---|
| `/esq:grill <idea>` | Resolve scope and consequential choices before planning, after reading by section the expertise modules the subject calls for (at most 5), a domain your code does not hold yet included; a choice your reference stack covers is not asked; for anything a person will see, it first checks how 2–3 established products serve the same job (at most 3 web searches per load-bearing decision) and asks you only when it proposes to depart from that norm, today's code counting as a cost, never the reason | A brief in `docs/plans/` carrying the `**Norm:**` it found (the job, each reference product with its URL and date), its `**Expertise:**` line (the modules read, or `none`) that `/esq:plan` inherits, and, for a reported failure, a fix the size of the failure; with `ESQ_CODEX=on`, a blind Codex pass (the task text sent out, effort `medium`, ≤5 min background, waited for) for at most 8 hidden assumptions, edge cases or contradictions with the code, folded into the rounds or the brief |
| `/esq:plan <brief-or-task>` | Design the work and its verifiable phases, starting architecture choices from your reference stack and reading by section the expertise modules its brief's `**Expertise:**` line names (or, with no such line, the ones its subject calls for), plus those its files or its stack touch; a shape a person will see starts from the brief's `**Norm:**` (checked the same way when there is no brief), a departure from it asked, never inferred, and a reported failure gets the fix for the failure | A plan committed on its own branch (cut from a unit still in flight, and landing into it first, when the plan must ship with that unit), its checks tried against the repository first, citing any lesson from `docs/LESSONS.md` that changed its design, each phase naming the expertise it loads, a backlog row for a domain no module or project skill covers, and a row for each candidate the brief left out of scope; when it replaces a surface, the inventory of what that surface did, any drop asked first |
| `/esq:build <plan>` | Implement and verify one phase, then stop; run from another branch over a clean tree, it switches to the plan's branch itself; adding a test the plan did not name only when it earns its place and deleting a red or flaky one that does not, weighing the lessons earlier cycles left on its files and reading the expertise modules they touch or the plan names; before a plan's first phase, while its branch holds no code yet, it first merges in what landed on the branch it started from; a plan's last phase also re-runs the earlier phases' checks its own work made stale, and repairs any it broke, so landing finds nothing left to fix; a screen built from a direction you picked is put beside that direction, and what differs without a reason is corrected, in two rounds at most; a built screen that shows data is tried with plausible worst-case data (a very long name, a missing field, a very large count) and tells a new account what will appear there and what to do first; a layout or approach the plan wrote that keeps it from what its Done promises is corrected and recorded, never asked | Task commits and an execution-log entry; for each screen built from a picked direction, one committed image of the pick beside the built screen, linked in the report; for each built screen that shows data, the worst values tried, what broke and what was fixed, or why it could not be tried; a repo fact in `docs/LESSONS.md` for a trap the phase hit and verified itself |
| `/esq:review <plan-or-commit-or-range>`, `/esq:review security` | Assess the delivered goal, what it removed, correctness, security, UX and design, and the tests it adds that are useless, duplicated or machine-dependent, against the expertise modules the change touches or its plan names, reading what a person sees as a first-timer against the `**Norm:**`, and the built screens against the accessibility and layout floor and the direction you picked, reusing the reads the build recorded and starting the app once only for those missing or out of date; `security` audits the whole committed tree at `HEAD` against every security module its stack or code shows, reading at most 250 KB of source per run | Review findings, each marked `(repeats L-<id>)` when it repeats a defect a lesson recorded; a departure from the norm nobody chose put to you as a decision; a contrast, focus, touch-target, layout or reduced-motion failure named by element, width and theme, and a gap from your pick that nothing explains; the screens it could not read, named; the calls build decided for you by hat; a corrective brief when needed; with `ESQ_CODEX=on`, a blind Codex review (the filtered diff sent out, capped at 200 KB, effort `medium`, ≤5 min background, waited for) judged into the findings. `security`: one fixes brief (`Source: … audit@<hash>`) with a `## Coverage` record of the modules and entry-point groups read, and a backlog row naming the groups not reached, which the next `/esq:review security` resumes from; no brief on a clean, complete run; never Codex |
| `/esq:fix <fixes-brief> [--accept B-NNN,...]` | Apply safe corrections or record explicitly accepted findings | Verified fix commits and updated findings; a lesson in `docs/LESSONS.md` for a fix whose contrast recurs beyond its line; on a plan-less brief, the re-review of its fix commits (`<base>..<last fix>`, the audited commit as base for a security audit's brief) |
| `/esq:land <plan>` | Verify readiness and merge the work into the branch it started from; run from another branch over a clean tree, it switches to the plan's branch itself; a backlog ID both branches minted is renumbered on the incoming branch, never asked | A local merge or an explained refusal, then every rollout step esq can run, and the next plan still in flight or, with none, the roadmap's next entries and `/esq:advance`; never a push. In a project with `docs/RELEASES.md`, one fact line on what the merge adds to each store's next build and the device checks it owes that build; never a build proposed |
| `/esq:release [<store> <event> \| cut [<version>] [--at <commit>] [--stores …] \| init \| import <path>]` | In a project that ships to Google Play or the App Store: see what each store has live, in review and held, what has been pushed since each live version and which device checks wait on the next build; record what a store console said; cut a build only when you ask — never suggested, whatever the batch's size or age | `docs/RELEASES.md` facts and one `release:` commit per recorded event; a cut writes `docs/releases/<version>.md` with paste-ready notes per store and listing language, each store's covering everything since its own live version, bumps one version for every store, commits, hands you the push and, once you confirm it, runs each store's declared build command once; never pushes or submits |
| `/esq:check <plan>` | Diagnose missed tasks, divergence and unplanned work phase by phase | A report and corrective brief; no review coverage |
| `/esq:work [item-or-text] [route]` | Investigate one item; do it now if trivial, reading first, by section, at most two expertise modules that cover the file it changes, otherwise recommend the method | Code commit and backlog close for small work; otherwise the next command — `/esq:advance B-NNN` when it needs a plan, a grill or a screen direction |
| `/esq:backlog [text-or-IDs]` | Capture, list, prioritize and update tasks, each classified by type, concern and layer (`app`/`infra`) when it is filed; `publish` exports them | `docs/BACKLOG.md`; `publish` writes a CSV, and a Google Sheet when a connector is available |
| `/esq:sweep` | Reconcile backlog items against evidence of delivery | Backlog closures; questions only for unresolved cases |
| `/esq:roadmap [plan-or-edit]` | Show and refresh the queue; `plan` derives its order under your recorded criterion (lens) and shows what the open work is made of; `place B-a, B-b` enters items in `Next` with a reason it writes, moving no existing entry | `docs/ROADMAP.md`; backlog concern, layer, priority and rank updates when ordering; a concern × layer and type table above the order, and a rebalance proposal when the head of the queue is short on user value |
| `/esq:advance [B-NNN \| entry \| plan …] \| docs/<brief>.md [instruction]` | The one entry point: set up a new project from its brief, then take the targets you name (backlog items, roadmap entries, plans; several at once, in your order) or, with no argument, the roadmap's `Now` then `Next` entries, pass any text after the targets word for word to every agent (a mistyped ID or slug still stops the run), render UI directions, check whether the walk would stop on a permission prompt, ask you everything in one round up front, then run unattended | For a project esq has not set up (imported specs in `docs/`, or the brief you name), the `/esq:harvest` intake and a first roadmap before the walk; inline fixes, rendered directions, grills you accept, the allow rules in `.claude/settings.local.json` when you pick **Write the rules**; then per unit, within an 8-hour bound stated up front, one plan, built, reviewed and landed locally, a plan already in flight carried too unless another worktree holds its branch, and a unit nested in it landed into it first; units that change the same files joined into one plan, or, when one already has a plan, taken one after the other so the second starts from what the first landed; one repair per plan for a stop that needs no answer from you; a build that stops keeps its edits in one `wip` commit on its own branch, so the other units go on; a gate parks its unit, is asked at the end, and your answer resumes that unit once; units blocked by the same cause get one question, and the answer resumes them all; a second gate reaches the final report in product terms, and a reply there (a letter, "go") is your answer, with no command to type; the roadmap refreshed after each land; then one pass over the defects the run itself filed: one worker fixes the small ones, each in its own commit with a test when one earns its place, the project's checks run once over them, and a fix they turn red is reverted; the others are asked at the end or entered in the roadmap's `Next` with a reason (at most two placements; past the deadline, placed only; with no roadmap, left ranked in the backlog); never pushes |
| `/esq:autopilot <plan> [n] [park] [instruction]` | Build remaining phases sequentially, one worker per phase, each given your instruction word for word; `n` caps the phases run; `park` is `/esq:advance`'s unattended mode: a gate is printed and the run stops instead of asking; run directly, its first lines warn when a command would stop on a permission prompt, with the rules to paste | Code and execution logs |
| `/esq:converge <plan-or-fixes-brief> [park] [instruction]` | Run review → fix, then plan → build → review any 🟡 left, or resume an existing brief (a `/esq:check` brief: fix, then the review it never had); run from another branch over a clean tree, it switches to the plan's branch itself, even after an early merge; each worker given your instruction word for word; `park` is `/esq:advance`'s unattended mode: a gate is printed and the run stops instead of asking; run directly, its first lines warn when a command would stop on a permission prompt, with the rules to paste | Readiness report, and a lesson for a 🟡 its corrective round closed whose contrast recurs; no merge |
| `/esq:epic [new title-or-slug]` | Group a theme spanning several plans and backlog items | `docs/epics/<slug>.md` |
| `/esq:worktree [name-or-action]` | Create, list, remove or merge linked worktrees; a merge renumbers a backlog ID both sides minted on the incoming branch | Separate working directories and reserved backlog ID blocks |
| `/esq:status` | Orient without changing anything | Plan, backlog, pending briefs, roadmap, whether the spec and architecture still describe the code (the verdict `/esq:land` uses), in a project with `docs/RELEASES.md` one fact line per app store (live, in review, batch, owed checks), and next action — `/esq:advance` when `docs/` holds imported specs esq has not adopted and no plan is under way |
| `/esq:harvest` | Recover decisions from the code, history and discussion; adopt a folder of imported specs in one pass | `docs/DECISIONS.md`, and in a project that ships to an app store, the offer to start `docs/RELEASES.md` in the same question round; for imported specs, also an overview, the contradictions settled in one question round, and a backlog row per module and per blocking gate |
| `/esq:spec` | Describe the product's live features and business rules | `docs/SPEC.md`, free of dated history comments; what a refresh changed goes in its commit message |
| `/esq:arch` | Refresh architecture and project instructions from the code | `CLAUDE.md`, project skills and `docs/ARCHITECTURE.md` |
| `/esq:ideas [focus] [features\|adjust\|content\|container]`, `/esq:ideas capture <n,…>` | Propose grounded ideas, user value first: new features, adjustments, content and container (architecture, structure, surfaces) | A ranked slate you pick from in one question; picked ideas become backlog rows with a suggested priority, the rest kept for a later `capture`; with `ESQ_CODEX=on`, a blind Codex slate (the focus sent out, ≤15 min background, waited for) joins the pool before the cut |
| `/esq:promise [page-or-feature] [--sense \| --copy] [--all]` | Check that what the product promises works in the running app; sweep it for UX nonsense; write or improve page copy | `docs/PROMISES.md` verdicts with evidence and a backlog row per promise that does not hold, per defect seen on the way and for the part of the ask it cannot judge; `--sense` backlog rows; `--copy` a before/after page, then approved copy committed page by page |
| `/esq:ui [screen-problem-spec-or-B-NNN] [--greenfield <brief-or-copy>]` | Inspect an existing interface (the journeys through a screen and every screen a change reaches, sliced when large, or a spec document of several journeys) or one screen a user misread, or explore one before implementation, checking how established products serve the user's job and, when the choice of look is yours, how their own pages do this screen today, and naming what a first-timer must learn that they do not ask | A rendered recommended direction across the screens it changes (two in `--greenfield`, or when the choice is yours), each drawn from a territory of the product's own domain (its documents, tools, materials, places) and, when the choice of look is yours (not for a fix that keeps the look), from references outside software it finds and cites itself (up to 3 captures, within 16 in all), developed from a sketch sheet of 4–6 takes it shows you that differ in composition and in what leads, never in colour alone, a script reading the two it develops apart from each other and from today's screen on ground, colour, typeface and composition, with the reason beside any pair still close, a screen that shows the product (a landing page, an onboarding step) drawing it from the product's real screens, never an invented one, each direction's palette, wording, type and layout written down and revised wherever any similar product would land on the same, never asking you for inspiration, a departure from the norm asked beside it, never decided, live, animated and walkable, built against the UI craft and accessibility expertise modules plus, read by section, any other module the subject calls for (a phone app's brief reaches the mobile ones), gated on contrast, focus, target size, a layout that holds from 320 to 1920 px, reduced motion and states (what a new account sees first included, which you can open from the page before choosing), component states, control contrast and accessible names, with each generic sign a script finds on it fixed or kept with a written reason, a comparison page, each direction's HTML source committed beside a planning brief whose `**Expertise:**` line names those other modules (an enriched grill brief keeps its line and only adds); each next slice filed as a backlog row holding its share of the mandate (the source, not the page, is what `/esq:build` builds from); backlog rows for the defects outside the work |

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
the plan started from. Run `build`, `converge` or `land` from any branch: with nothing
uncommitted, each switches to the plan's branch itself.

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
those two were kept. A script then reads the first screen of the two on four things: the ground, the
main colour, the kind of typeface and the composition. When fewer than two differ, or when both
stay close to today's screen, it picks or redraws once, and reads the finished screens again.
A pair still too close, or one the script could not tell, reaches you with the reason written beside it.
Up to 3 of its captures go to references, the class's pages included, within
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
contrast, focus, 44 px targets (48 px when shipping Android), a layout that holds at 320, 390,
768, 1280 and 1920 px (no sideways scroll, no broken image, no text covered by another element;
every control it adds or moves on a screen with a phone layout is also captured at ~390 px), reduced motion,
its first-use, empty, loading and error states, and each control's states, contrast and name, read by
one bundled script that drives its own headless Chrome, so no run writes those checks again.
The same script names the signs that make a screen look machine-made: gradient text, a purple-to-blue
gradient, a coloured stripe on a rounded box, a card in a card, untinted greys, more than six font
sizes, tracked uppercase labels, emoji as icons, a coloured glow, identical icon cards. It also names
a headline or main action below the fold at 1280 × 800, a button label on two lines, text still
hidden once the page has settled, and text cut off by its own box with nothing to show it, or running
out of its card (`cut-text`). Each one is fixed, or kept with a written reason you read beside
the direction and in the brief; a sign never blocks a direction.
Contrast is WCAG AA, the floors 2.1 and 2.2 share: 4.5:1 for text, 3:1 for large text, control
boundaries, icons and focus. `/esq:build` holds the screens it builds to the same floors, computed
from the tokens before each commit and read again by that script on every screen it can open,
those behind sign-in included, where it also fixes the layout failures and fixes or keeps each sign, the reason
written in the plan's log; `/esq:plan` writes them into each UI task as numbers, and `/esq:review` reports
a failure on a built screen by element, width and theme. Each direction's own HTML (no embedded screenshots, one section per screen)
is committed beside the brief, and that is what `/esq:build` reads when it builds the screen,
so a mockup is never too big to read.

**Will it hold with real people's data?** Before it checks a screen that shows data, `/esq:build` adds
one plausible worst record among ordinary ones, on a local or test environment only: a very long name,
an email that cannot wrap, a missing optional field, a very large count and a count of exactly 1. What
breaks is fixed in the same phase, in two rounds at most, and the record is removed when the check
ends. The log says, per screen, which values were tried, what broke and was fixed, what is left, and
which screens could not be tried and why. None of it stops the build.

**What does a new account see?** A screen that holds nothing yet says what will appear there, what
that does for the person, and offers the one action that starts it. That is a different screen from a
filter with no result. `/esq:ui` draws it in each direction, with a link on the comparison page so you
can open it before choosing, and `/esq:build` builds it even when the plan forgot it. An app that
cannot tell a new account from an emptied list shows one state that serves both, and the log says so.

**Did it build what you picked?** For each screen built from a direction, `/esq:build` gives you
one image: your pick on the left, the built screen on the right, at the same width and theme. A
difference nobody chose (hierarchy, composition, type, colour, a missing state or motion) is
corrected in the same phase. One kept on purpose is listed with its reason, and comes back to you
at landing under *Decided for you*, with how to undo it, when you could have chosen otherwise. One
still there after two rounds of correction is named as left; it never stops the build. A screen
behind sign-in is compared and measured too, when the build can sign in with a test account on a
local or test environment, never with your own login: the session stays out of git and is deleted
when the check ends. A read that ended on the login page never counts, and the report names each
screen that was not read. With no browser it says the comparison was not made.
`/esq:review` then looks at the same images with fresh eyes, and a gap nothing explains is a finding.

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
