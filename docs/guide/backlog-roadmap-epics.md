# Backlog, roadmap and epics

[← back to the README](../../README.md)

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
  applies one edit per line (`add`, `X before Y`, `why X: …`) in one run and one commit.
  `/esq:roadmap place B-a, B-b` enters items in `Next` for you: it writes the reason from each
  item, puts them where your lens ranks them, joins those that change the same files, and moves
  no entry you already had. A finished plan does
  not close its items by itself: `/esq:sweep` closes one only with evidence of its
  whole outcome.
- `/esq:advance` takes the targets you name, in your order — backlog items (`B-NNN` names
  the item alone), roadmap entries by slug in any horizon, plans by slug or path, mixed
  freely, then any instruction in your own words (`/esq:advance B-211 only what is needed`),
  which every agent of the run receives word for word — or, with no argument, the roadmap's `Now` entries, then its `Next` ones; in a project esq has not set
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
  merge is local and nothing is pushed: publishing stays yours. Once the last unit is
  taken, one pass settles the defects the run filed on its way: a single worker fixes the
  small ones, each in its own commit with a test when one earns its place, runs your project's checks once over
  them all, takes back a fix they turn red, and closes the rows whose fix holds. What needs
  a plan goes into the roadmap's `Next` with a reason, so the next bare `/esq:advance` takes
  it, and what needs your choice is asked at the end. After the deadline nothing more is
  fixed, only placed; with no roadmap, the rows stay ranked in the backlog. Ideas and pure
  polish stay in the backlog and are counted in the report. Anything still waiting
  on you — each parked gate with `/esq:advance <plan>` to resume it, units not started
  before the deadline — is one numbered list under NEEDS YOU, most valuable first, and
  `→ Next` is always its first line.
- `/esq:ideas [focus]` proposes grounded features, adjustments, content and container
  changes, and captures the ones you pick as backlog rows.
- `/esq:epic new <title>` creates a theme; tag work with `epic:<slug>`. An epic only groups and
  reports: its open items are worked by `/esq:advance` (through the roadmap entry that covers it),
  never handed back to you to plan by hand.
