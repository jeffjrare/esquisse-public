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
  and your answer finishes that unit. The small bugs it uncovers on the way are fixed
  before it ends; the larger ones are asked about or placed in the roadmap's `Next`.
- **The roadmap, hands off:** `/esq:advance` alone works the roadmap's `Now`
  entries, then its `Next` ones, the same way.
- **Lost?** `/esq:status` shows where things stand and the next step, and changes
  nothing.

Nothing is pushed: publishing stays yours. Each step `/esq:advance` runs is also a
command of its own, in the [command reference](docs/guide/commands.md).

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
  success states and what a new account sees first, tried with worst-case data
  (long names, missing fields, large counts), and reviewed as part of the
  delivery. Right-sizing trims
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

| Command | What it does |
|---|---|
| `/esq:advance [targets] [instruction]` | The entry point: plan, build, review and merge locally the items, plans or roadmap entries you name, under any instruction you add in your own words, asking everything up front, then fix or place the bugs it uncovered |
| `/esq:work [item-or-text]` | Look into one item, do it now if small, otherwise hand it to `/esq:advance` |
| `/esq:status` | Where things stand and the next step; changes nothing |
| `/esq:grill <idea>` | Settle scope and the choices only you can make, before planning |
| `/esq:plan <brief-or-task>` | Write a plan with verifiable phases, on its own branch |
| `/esq:build <plan>` | Implement and verify one phase |
| `/esq:autopilot <plan>` | Build the remaining phases unattended |
| `/esq:review <target>` | Check the goal was delivered and the code is sound; `security` audits the whole tree |
| `/esq:fix <fixes-brief>` | Apply the safe corrections a review found |
| `/esq:converge <plan-or-brief>` | Review → fix → re-review until clean, unattended |
| `/esq:check <plan>` | Diagnose drift between a plan and what was built |
| `/esq:land <plan>` | Merge finished, reviewed work into the branch it started from; never pushes |
| `/esq:release` | For an app-store product: what each store has live, in review and owed |
| `/esq:backlog [text-or-IDs]` | Capture, list and prioritize work items |
| `/esq:sweep` | Close backlog items that were delivered |
| `/esq:roadmap` | The order of the work and why |
| `/esq:epic [title-or-slug]` | Group a theme spanning several plans and items |
| `/esq:ui [screen-or-problem]` | Audit a screen in the running app and render directions to choose from |
| `/esq:promise [page-or-feature]` | Check that what the product promises works, and write its page copy |
| `/esq:ideas [focus]` | Propose grounded ideas, user value first |
| `/esq:harvest` | Recover decisions from code and history; adopt imported specs |
| `/esq:spec` | Describe the product's live features and rules in `docs/SPEC.md` |
| `/esq:arch` | Refresh `CLAUDE.md`, project skills and `docs/ARCHITECTURE.md` |
| `/esq:worktree [name-or-action]` | Parallel sessions in linked worktrees |

Every argument, mode and result: [docs/guide/commands.md](docs/guide/commands.md).

## Guides

- [Commands — full reference](docs/guide/commands.md): each command's arguments, what it reads, what it writes.
- [How it works](docs/guide/how-it-works.md): the cycle, and what lands in your repository.
- [Review, fixes and landing](docs/guide/review-and-landing.md)
- [Backlog, roadmap and epics](docs/guide/backlog-roadmap-epics.md)
- [Expertise modules](docs/guide/expertise.md): the domain knowledge esq chooses for you, and what it costs.
- [Sessions, privacy and options](docs/guide/sessions-and-options.md): parallel sessions, models, telemetry, hooks, Codex as a second opinion, your reference stack.

## Privacy

Telemetry is local and optional (`ESQ_TELEMETRY=off` turns it off) and never records
prompts, responses or code. Nothing is sent anywhere unless you opt in to Codex with
`ESQ_CODEX=on`, which sends the text and diffs it needs to OpenAI under your own account.
Details: [Sessions, privacy and options](docs/guide/sessions-and-options.md).

## Contributing

Read [CLAUDE.md](CLAUDE.md) for the project's goals and editing rules, and
[docs/MAINTAINING.md](docs/MAINTAINING.md) for the audit, release and research tools.
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes how the pieces fit.

## License

MIT — see [LICENSE](LICENSE). Contributions and forks welcome.
