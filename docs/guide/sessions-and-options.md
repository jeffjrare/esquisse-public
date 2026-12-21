# Sessions, privacy and options

[← back to the README](../../README.md)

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
