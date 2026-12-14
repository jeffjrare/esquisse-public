# Brief: An overnight walk never stalls on a permission prompt

## Task
The owner starts `/esq:advance` from the phone and walks away. Today the walk can sit seven hours on an "Allow?" prompt, because nothing checks before the unattended stage whether the commands it will run are allowed in the session's permission mode. After this change, before the walk goes unattended, esq reads the permission mode and the allow rules from the project's and the user's settings (read only), lists the commands that would prompt, and, when there are any, puts one question in advance's single up-front round: write exactly those allow rules to this project's `.claude/settings.local.json`, run anyway, or stop so the owner can switch to auto mode. The announced bound then says truthfully whether the night will run alone.

## In scope
- One deterministic CLI reading (verb shape is the planner's): given the walk's targets, it returns the session's effective permission mode as far as settings files reveal it, the commands the walk will run, which of them no allow rule covers, and the exact allow-rule block that would cover them. It reads `.claude/settings.json`, `.claude/settings.local.json` and `~/.claude/settings.json` (and a managed settings file where one exists); it never writes under `~/.claude/`.
- The commands counted as "will run": `esq`, `git` (switch, merge, commit, revert, status, log), `node`, `./scripts/audit.sh` or the project's equivalent named in the plans, the targeted plans' `(auto)` step commands (one inline-code span per step, the format landing already extracts), plus the Edit and Write tools, which prompt in default mode.
- `/esq:advance`: the result goes in the announce line ("N commands will ask for permission", or "nothing will ask") and, when N > 0 in default or accept-edits mode, one question in the question round with three options: **Write the rules** (to `.claude/settings.local.json`, merged into its `permissions.allow`, existing entries kept), **Run anyway** (the walk waits at the first prompt), **Stop** (switch to auto mode, then re-run). The write happens only on that pick.
- `/esq:autopilot` and `/esq:converge` invoked directly: the same reading in their bound line, warning only (they have no up-front round); the block to paste is printed.
- README: the paragraph on permissions (around l.446) and advance's row say what the walk now checks and what it may write on your pick.

## Out of scope
- Any write under `~/.claude/`, and any write to the committed `.claude/settings.json`.
- Changing the session's permission mode: a skill cannot, and esq never tries.
- A `PermissionRequest` hook or anything that auto-approves a prompt at run time.
- Predicting the auto-mode classifier's verdicts: in auto mode the walk is reported as "won't stall"; an action the classifier blocks fails its step and parks its unit through the existing gates.
- Commands a worker improvises outside the plan (an exploratory `grep`, a dev server the build decides to start): the reading covers what the plans and esq's own procedure name, and says so.
- Warning about `bypassPermissions` or `dontAsk`: the first never prompts; the second denies instead of prompting, so the reading names it as "denies instead of asking: steps outside the allow rules fail and park their unit".

## Resolved decisions
- What the walk does when it predicts prompts: offer to write the rules in the question round, or run anyway, or stop — user chose.
- Target file for the rules: `.claude/settings.local.json`, the personal, gitignored file. It widens only the owner's own permissions, and the committed `settings.json` is shared team policy (see D-ship-policy-authority-from-the-destination-ref's reasoning on settings.json and settings.local.json). Inferred, and implied by the option the user picked.
- Auto mode counts as "won't stall": in an interactive session, after 3 blocks in a row the user gets about two minutes to answer, then the action is blocked and Claude keeps working. Source: code.claude.com/docs/en/permission-modes and code.claude.com/docs/en/auto-mode-config (checked 2026-12-13).
- dontAsk denies a tool call that would prompt instead of asking, and a subagent's tool calls are judged by the main conversation's rules. Source: code.claude.com/docs/en/permission-modes and code.claude.com/docs/en/sub-agents (checked 2026-12-13).
- Matching is deterministic and lives in the CLI, not the model (CLAUDE.md, rule 3). The rule-matching semantics follow Claude Code's documented `Tool(specifier)` forms, prefix `:*` / `*` wildcards, deny over ask over allow.
- `esq` itself is already pre-approved by every skill's `allowed-tools: Bash(esq *)` (docs/ARCHITECTURE.md l.19), so it is counted as covered.
- Reference stack: not applicable (this is plugin work; `esq stack` covers application projects).

## Constraints & context
- SPEC § Unattended roadmap walk promises the walk "runs unattended and asks nothing more"; this work is what makes that true in default mode. Every question stays in the one up-front round (advance's "Every question comes in the one round, up front").
- Never block (CLAUDE.md rule 1): an unreadable or malformed settings file is a finding in the reading ("could not read <file>: <reason>"), never a stop; the walk proceeds as it does today.
- Security: this widens permissions. The write is opt-in per walk, lists exactly the rules it adds, merges without dropping existing `allow`, `deny` or `ask` entries, and never adds a rule wider than the command that needs it (no bare `Bash` or `Bash(*)`). A `deny` or `ask` rule matching a needed command is reported as such and never overridden.
- Settings files are JSON: a write must keep the file parseable and atomic (plugin-runtime skill: atomic writes).
- `(auto)` commands are free text inside one inline-code span; a step whose command cannot be extracted is reported as "not predictable", never guessed.
- B-247 (just landed, 2a73b0c) changed advance's notification lines in the same file; B-243 will change the undo line. Keep those edits intact.

## Done looks like
- In a scratch project in default mode, with a plan whose `(auto)` step runs `pnpm test`, `/esq:advance <slug>` announces "2 commands will ask for permission" (or the actual count) and its question round offers the three options; picking **Write the rules** adds exactly the listed rules to `.claude/settings.local.json`, keeps every existing entry, and the unattended stage then runs without a prompt.
- In auto mode the announce line says nothing will stall; in bypassPermissions it says nothing will ask; in dontAsk it says steps outside the rules will fail and park.
- `/esq:autopilot <plan>` in default mode prints the same count and the block to paste in its bound line, and asks nothing new.
- The CLI reading has node tests over fixture settings files: allow coverage, wildcard forms, deny over allow, a malformed file, a missing file.
- `./scripts/audit.sh` passes and the README describes the check.

## Deferred to planning
- The CLI verb's name and output shape, and whether it reuses landing's `(auto)` command extraction directly.
- How the effective mode is known: settings `defaultMode`, a hook-provided mode, or both, and how a session started with a CLI flag that settings cannot show is reported ("mode unknown: assumed default").
- Whether Claude Code picks up a `settings.local.json` change mid-session; if it does not, the write option's consequence must say "takes effect after you restart the session", and the plan must test it.
- Phasing between the CLI reading, advance's question, the autopilot/converge bound lines and the README.

## For /esq:plan
<!-- This brief is the scoped input for /esq:plan. Run /esq:plan in a fresh session; it
will detect and consume this brief. Do not edit below this line. -->
