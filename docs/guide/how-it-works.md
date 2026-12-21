# How it works

[← back to the README](../../README.md)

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
