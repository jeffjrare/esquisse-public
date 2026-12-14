# An overnight walk never stalls on a permission prompt

**Branch:** esq/overnight-walk-no-permission-stall

**Origin:** main

**Reviewed at:** 87ac1d8cf683d6f5bbf847b903f968ef666f5eb7

## Context
The owner starts `/esq:advance` from the phone and walks away; today the walk can sit seven hours on an "Allow?" prompt, because nothing checks, before the unattended stage, whether the commands it will run are allowed in the session's permission mode (B-242, brief `docs/plans/2026-12-13-overnight-walk-no-permission-stall.brief.md`). SPEC § Unattended roadmap walk already promises the walk "runs unattended and asks nothing more"; this plan makes that true in default and accept-edits mode, without changing the promise's text. Skills pre-approve only `Bash(esq *)` (README l.446), so every other command a worker runs (`git commit`, a plan's `pnpm test`, an Edit) is under the user's own rules. `/esq:spec` and `/esq:arch` are follow-ups the user may run later (the CLI and hook components gain a verb and a handler); neither is a prerequisite.

## Goal
Before the walk goes unattended, the owner sees whether the night will run alone, and with one pick in advance's single question round can make it so — the exact allow rules written to their own `.claude/settings.local.json`, nothing else touched.

## Done looks like
- In a scratch project in default mode, with a plan whose `(auto)` step runs `pnpm test`, `/esq:advance <slug>` announces "2 commands will ask for permission" (or the actual count) and its question round offers the three options; picking **Write the rules** adds exactly the listed rules to `.claude/settings.local.json`, keeps every existing entry, and the unattended stage then runs without a prompt.
- In auto mode the announce line says nothing will stall; in bypassPermissions it says nothing will ask; in dontAsk it says steps outside the rules will fail and park.
- `/esq:autopilot <plan>` in default mode prints the same count and the block to paste in its bound line, and asks nothing new.
- The CLI reading has node tests over fixture settings files: allow coverage, wildcard forms, deny over allow, a malformed file, a missing file.
- `./scripts/audit.sh` passes and the README describes the check.

## Approaches considered
- **A read-only CLI reading plus an opt-in write verb, the session mode handed over by a narrow PreToolUse hook (chosen).** `esq permissions check [<plan>…]` computes, deterministically, the commands the walk will run (esq's own procedure list, plus each targeted plan's `(auto)` commands through the existing `extractAutoCommand`), matches them against the merged `deny`/`ask`/`allow` rules of the managed, local, project and user settings, and answers the uncovered ones, the exact rule block and one `summary` sentence the skills print verbatim. `esq permissions allow [<plan>…]` recomputes the same reading and merges exactly its `rules` into `.claude/settings.local.json`. The mode a session runs in (Shift+Tab, `--permission-mode`) is invisible to settings files; the only deterministic source is the hook input's `permission_mode` field (code.claude.com/docs/en/hooks, checked 2026-12-13). A new handler, gated by the hook `if` field to `Bash(*esq permissions*)`, writes that one value to `<git-dir>/esq/permission-mode.json` just before the CLI runs, so it costs nothing on any other tool call. User benefit: the reading is true after the owner switches to auto mode and re-runs (the brief's **Stop** option), which a settings-only reading would get wrong. Cost: one more handler (six handlers, six events).
- **Settings-only mode (`permissions.defaultMode`), no hook.** Cheaper by one handler, but the brief's own **Stop** path (switch to auto with Shift+Tab, re-run) would read "default" again and ask the same question: the reading would be wrong exactly when the owner did what it told them. Rejected; settings `defaultMode` stays the fallback when no fresh hook record exists, reported as such.
- **Structurally different: a `PermissionRequest` hook that auto-approves at run time.** Removes prompts without a question, but it is an unbounded runtime approval of whatever a worker improvises — out of scope by the brief and a wider trust grant than the exact rules. Rejected.

## Recommendation
The first approach. The CLI owns structure (rule parsing, matching, the merge write), the skills own only when to ask (CLAUDE.md rule 3); the reading never stops a walk (rule 1): an unreadable file is a finding, an unknown mode is "assumed default".

Matching semantics, from code.claude.com/docs/en/permissions (checked 2026-12-13): rules evaluate deny, then ask, then allow, across every scope; lists merge across files; `*` matches any text anywhere, a trailing ` *` (or `:*`) also matches the bare command; a compound command (`&&`, `||`, `;`, `|`, `|&`, `&`, newline) needs every subcommand allowed, while a deny or ask on any subcommand applies; bare `Bash` matches all; `Edit` rules cover every file-editing tool. `permissions.defaultMode` values `auto` and `bypassPermissions` do not take effect from project or local files. Edits to settings files reload into the running session without restart, and a `.claude/settings.local.json` created mid-session is loaded (code.claude.com/docs/en/settings § When edits take effect, checked 2026-12-13): the write's consequence is "takes effect now", no restart line. The local file lives at the repository root (in a worktree, the main checkout's root) and its allow rules apply without the trust step only while it is untracked (same page).

Settled here:
- **Procedure commands** are one constant in the new module: `git` subcommands `add, switch, log, show, status, commit, write-tree, branch, rev-parse, ls-tree, grep, diff, rm, restore, checkout, revert, mv, ls-files, merge`, `node`, `./scripts/audit.sh` (counted only when the repo has that file), and the Edit tool. `esq` is counted covered (every skill's `allowed-tools: Bash(esq *)`). Each git subcommand gets its own rule, `Bash(git <sub> *)`; an `(auto)` command gets its exact text, `Bash(<command>)` (per subcommand when compound); Edit gets `Edit(/**)` (anchored at the session's working directory in a local file). Never a bare `Bash`, `Bash(*)` or `Bash(git *)`. Built-in read-only commands are not modeled: an extra harmless rule beats a missed prompt.
- **Mode answer:** `mode.value` from a hook record younger than 120 s, else the highest-precedence `defaultMode` the files allow, else `default` with `mode.source: "assumed"`. `permissions.denyInsteadOfPrompting: true` in user settings reads like `dontAsk`. Verdicts: `asks` (default, acceptEdits — which covers Edit — or plan), `nothing-asks`, `wont-stall` (auto), `never-asks` (bypassPermissions), `denies` (dontAsk).
- **The write** refuses, as a finding with nothing written, a malformed local file and a local file tracked by git (writing it would dirty the tree every later clean-tree check reads, and a tracked file waits for trust). When the file is neither tracked nor ignored it appends `/.claude/settings.local.json` to `<git-common-dir>/info/exclude`, as Claude Code does with the global excludes when it writes the file itself, so the walk's clean-tree checks stay green. It never adds a rule for a command a deny or ask rule matches; those are reported.
- Plans the walk writes overnight (units still to triage) cannot be read before they exist: the summary says so, and B-242's follow-up is filed as B-249 (see Risks).

Reference stack: not applicable (plugin work; `esq stack` covers application projects).

## Security notes
This widens the owner's permissions, so the write is the trust boundary. It happens only on the owner's pick in the question round (or by the owner running the verb), writes only `.claude/settings.local.json` (plus, when the file is untracked and unignored, one line in the repository-local `info/exclude`), never under `~/.claude/` and never the committed `.claude/settings.json`; it merges into `permissions.allow` keeping every existing `allow`, `deny`, `ask` entry and every other key, through `atomicWrite` (creating `.claude/` and the file when absent), and adds only the exact rules the reading listed — the rules come from the CLI's own recomputation, never from model-supplied text. The hook record holds the mode and a timestamp only: no session id, no command text, no path.

## Phases

### Phase 1 — The reading: what will ask, in which mode
- **Goal:** `esq permissions check [<plan>…]` answers the session's mode, every command the walk will run with its coverage, the uncovered count, the exact rule block and a one-line summary, with the session mode handed over by a narrow PreToolUse hook.
- **Files touched:** `plugin/lib/permissions.mjs` (new), `plugin/lib/cli.mjs`, `plugin/scripts/record-permission-mode.mjs` (new), `plugin/hooks/hooks.json`, `tests/cli/permissions.test.mjs` (new), `tests/cli/fixtures/permissions/` (new), `tests/hooks/hooks.test.mjs`, `README.md`, `CLAUDE.md`, `.claude/skills/plugin-runtime/SKILL.md`
- **Tasks:**
  - Task 1.1: feat(cli): `esq permissions check` reads the walk's commands against the merged settings rules. New `plugin/lib/permissions.mjs` (built-ins only; `git` the one process, every `execFileSync` with `maxBuffer: 256 * 1024 * 1024` per L-57e1e22f77): reads `.claude/settings.json` and `.claude/settings.local.json` at the repository root (main checkout root in a worktree, from `git rev-parse --path-format=absolute --git-common-dir`), user settings at `$CLAUDE_CONFIG_DIR/settings.json` else `~/.claude/settings.json`, and the managed file (`/etc/claude-code/managed-settings.json` + `managed-settings.d/*.json` on Linux, `/Library/Application Support/ClaudeCode/managed-settings.json` on macOS; a `NODE_ENV=test` + `ESQ_TEST_MANAGED_DIR` seam); a missing file is silent, an unreadable or malformed one is a `findings` entry (`could not read <file>: <reason>`). Gathers the procedure constant and each plan's `(auto)` commands via `autoSteps` + `extractAutoCommand` (a step resolving to `null` goes to `unpredictable` with plan and phase, never guessed); splits compound commands on the documented separators; matches per the Recommendation's semantics. Answer: `{mode:{value,source}, verdict, summary, commands:[{command, kind, origin, status: covered|asks|denied|ask-rule}], asks, rules, unpredictable, findings, localFile}`. Wired in `cli.mjs` as group `permissions`, action `check`, plan paths positional; a non-existent plan path is refused (exit 2) like any unknown target.
  - Task 1.2: feat(hooks): record the session's permission mode when `esq permissions` runs. `record-permission-mode.mjs` exports a pure `recordPermissionMode(input, environment)` returning `{mode, at}` only for a Bash `tool_input.command` containing `esq permissions` and a `permission_mode` from the documented closed set, `null` otherwise; its main writes `<git-dir>/esq/permission-mode.json` atomically, never blocks the call, prints nothing and exits 0 on any error. `hooks.json` gains a second `PreToolUse` entry, matcher `Bash`, `"if": "Bash(*esq permissions*)"`, timeout 5. `permissions.mjs` uses a record younger than 120 s.
  - Task 1.3: docs: the CLI verb and the sixth handler in README's piece table (CLI and Hooks rows: "Six handlers on six events", what the mode record holds), `CLAUDE.md`'s "five hook handlers" and `.claude/skills/plugin-runtime/SKILL.md`'s handler count and a one-line rule for the new handler (writes only the mode record, `if`-gated).
- **Verification:**
  - `(auto)` `node --test tests/cli/permissions.test.mjs` — the reading's suite passes over fixture settings files: an exact allow covers; `Bash(pnpm test *)` and `Bash(pnpm test:*)` cover `pnpm test` and `pnpm test src/a.test.ts` while `Bash(pnpm run *)` does not; a user-scope deny beats a local allow and is reported `denied`, never listed in `rules`; a project ask beats an allow (`ask-rule`); a compound `a && b` with only `a` allowed asks for `b` alone; a malformed local file is a finding and the reading still answers; a missing user file is silent; `defaultMode: "auto"` in a local file is ignored while in user settings it gives `wont-stall`; a fresh hook record overrides settings and a 10-minute-old one does not; `dontAsk` gives `denies`; no `rules` entry is ever bare `Bash`, `Bash(*)` or `Bash(git *)`; a step with two code spans is `unpredictable`; nothing is written anywhere (tree compared before and after).
  - `(auto)` `node --test tests/hooks/hooks.test.mjs` — the hooks suite passes, including `recordPermissionMode`: a matching command with `permission_mode: "auto"` yields `{mode:"auto", at}` and no other key; another command, a missing or unknown mode yields `null`.
  - `(auto)` `grep -nE "five hook handlers|Five handlers|five handlers" CLAUDE.md README.md .claude/skills/plugin-runtime/SKILL.md` — no match (exit 1): every live count says six.

### Phase 2 — The question, the write, and the bound lines
- **Goal:** `/esq:advance` announces the reading and, when commands would ask in default, accept-edits or plan mode, puts **Write the rules / Run anyway / Stop** in its one question round; `esq permissions allow` performs the pick; `/esq:autopilot` and `/esq:converge` invoked directly carry the reading and the block to paste in their bound line; the README says what the walk checks and what it may write.
- **Files touched:** `plugin/lib/permissions.mjs`, `plugin/lib/cli.mjs`, `tests/cli/permissions.test.mjs`, `plugin/skills/advance/SKILL.md`, `plugin/skills/autopilot/SKILL.md`, `plugin/skills/converge/SKILL.md`, `README.md`
- **Tasks:**
  - Task 2.1: feat(cli): `esq permissions allow [<plan>…]` merges exactly the reading's rules into the local settings file. Recomputes `check`, then writes `rules` into `permissions.allow` of `<root>/.claude/settings.local.json` (creating the directory and file when absent; `atomicWrite` otherwise, since it `stat`s an existing target), deduplicated, every other key and entry kept byte-for-byte in meaning, 2-space JSON. Refuses with a finding and writes nothing for a malformed or git-tracked local file; appends `/.claude/settings.local.json` to `<git-common-dir>/info/exclude` when `git check-ignore` says the file is not ignored. Answers `{added, kept, file, excluded, findings}`; with nothing to add it writes nothing.
  - Task 2.2: feat(advance): announce the permission reading and put its question in the one up-front round. Preflight step 7 runs `esq permissions check <every carried plan path>` and the announce line gains `; <summary>`, plus ` — <n> plan(s) still to write: their checks are read when written` when units have items to triage. The question round gains, when `verdict` is `asks`, one question (it alone opens the round when nothing else did; the round's `PushNotification` counts it): the summary and the rule block verbatim, options **Write the rules (Recommended)** — consequence: adds exactly these rules to `.claude/settings.local.json`, keeps every existing entry, takes effect now — **Run anyway** — the walk waits at the first prompt — and **Stop** — switch to auto mode (Shift+Tab, or `claude --permission-mode auto`), then re-run the same `/esq:advance` line. On **Write**: run `esq permissions allow <same plans>` and print its `added`; a finding is reported and the walk proceeds as **Run anyway**. On **Stop**: end with the report and the re-run line. Without `AskUserQuestion`: print the block to paste and proceed. `denies`, `wont-stall`, `never-asks`, `nothing-asks` ask nothing. B-247's notification lines and the undo line B-243 will change stay intact.
  - Task 2.3: feat(autopilot, converge): carry the reading in the bound line when invoked directly. Without `park`, each resolved-target line gains `; <summary>` from `esq permissions check <plan>` (converge: the plan its target resolves to), and when `verdict` is `asks` the rule block is printed under it to paste; nothing is asked and nothing written. With `park` (advance already read it), no call.
  - Task 2.4: docs(readme): the permissions paragraph (l.446) and advance's command row say what the walk checks before it goes unattended, the three choices, and that it writes `.claude/settings.local.json` only on your pick; autopilot's and converge's rows name the warning.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — PASS: it runs the product suites, where `tests/cli/permissions.test.mjs` now also proves `allow`: a local file holding allow/deny/ask entries and an unrelated key keeps all of them and gains exactly the reading's `rules`; a second run adds nothing and writes nothing; an absent `.claude/` is created; a malformed or tracked local file is refused with the file byte-identical; an unignored file gets its `info/exclude` line once; a rule matched by a deny is never added; and its structure and plugin checks hold the edited skills, `hooks.json` and the README table.

## Risks
- **Pre-mortem — the likeliest reason the owner still finds a stalled walk:** a unit whose plan is written overnight runs a command no rule covers (its own test runner). The reading cannot see a plan that does not exist yet; the announce line says so, and the follow-up — re-reading each plan the walk writes and parking the unit instead of stalling when it would ask — is filed as B-249 in this plan's commit, so the mandate is not lost.
- A worker that rephrases an `(auto)` command (adds a flag) misses its exact rule and prompts. Build runs `(auto)` steps verbatim, which is what landing's proof reuse already relies on; improvised commands are out of scope by the brief, and the summary says the reading covers what the plans and esq's procedure name.
- The procedure constant can drift from what the skills spell. Watch during build: the constant is derived from the walk skills' `git` code spans at planning time (counted above); a missed subcommand costs one prompt, never a wrong write.
- The `if` hook field or `permission_mode` may be absent in an older Claude Code: the handler filters the command itself, and without a record the reading falls back to settings, then "assumed default" — honest, never a stop.
- A local file kept somewhere else (repository root owned by another user, home-directory repo; code.claude.com/docs/en/settings) is outside this plan's root rule; the write would land at the root and not be read. Rare; the answer names `file` so the owner can see it.
- **Outstanding observation, unproved by this plan's checks:** the end-to-end Done-looks-like walk (a scratch project in default mode, the question asked, the pick written, the night unprompted) is model behavior in a live session; the CLI's matching and write are proved by tests, the skill flow is not, and the owner's first overnight walk is that observation.

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-13

**Plan committed at:** ef4ea5f

**Commits:** d8816e6, 7be0b89, 3558ef1

**Verified:** 3558ef1ef3f7d4aa31eed03a53ecfc48bed86762
- `node --test tests/cli/permissions.test.mjs`
- `node --test tests/hooks/hooks.test.mjs`
- `grep -nE "five hook handlers|Five handlers|five handlers" CLAUDE.md README.md .claude/skills/plugin-runtime/SKILL.md`

**What got built:** `esq permissions check [<plan>…]` (plugin/lib/permissions.mjs) answers the session's mode, every command the walk and the named plans' (auto) steps will run with its coverage by the merged managed/local/project/user rules, the uncovered count, the exact rule block and a one-line summary; a sixth hook handler (record-permission-mode.mjs, PreToolUse, if-gated) records the session's permission_mode under the git dir for the reading to use for 120 s.

**Verification:**
- (auto) node --test tests/cli/permissions.test.mjs — 15 pass, 0 fail (~2 s); deny and freshness assertions each seen red once under a deliberate mutation, source restored
- (auto) node --test tests/hooks/hooks.test.mjs — 46 pass, 0 fail (~2 s)
- (auto) grep -nE "five hook handlers|Five handlers|five handlers" CLAUDE.md README.md .claude/skills/plugin-runtime/SKILL.md — no match (exit 1)
- (extra) scripts/check-plugin.sh — plugin, CLI, native hooks (with the new `if` field) and 24 skills validate
- Whole product suites not run here: cli.mjs gained one dispatch branch and hook-io.mjs two additive exports, no existing caller changed; Phase 2 (the last) runs ./scripts/audit.sh as written

**Decided for you:**
- architecture: PERMISSION_MODES, the record path and its 120 s freshness live in plugin/scripts/hook-io.mjs (not in the new handler), because plugin/lib may import only hook-io's pure helpers and writer and reader must share one closed set — undo: move the three constants into record-permission-mode.mjs and permissions.mjs
- architecture: the hook `if` is `Bash(*esq*permissions*)` rather than the plan's `Bash(*esq permissions*)`, so the skills' explicit-path fallback `"$CLAUDE_PLUGIN_ROOT/bin/esq" permissions …` also records the mode; the handler still filters on its own regex — undo: narrow the `if` in plugin/hooks/hooks.json

**Surprises / decisions made during execution:** - hook-io.mjs was touched though the plan's Files touched did not list it (see Decided for you).
- The rule block omits an (auto) command's exact rule when a procedure rule already listed implies it (`Bash(node *)` covers `node --test …`, `Bash(./scripts/audit.sh *)` covers `./scripts/audit.sh`), so the block is the minimal set; the command still counts in `asks`.
- A procedure command (`git commit`) counts as covered only when a rule admits it both bare and with arguments, so a narrow `Bash(git commit -m *)` reads as asks — conservative by design.
- README also gained a Privacy paragraph line on what the new handler writes, and the CLI row names the verb (README rule: every paragraph about it).

**Backlog candidates:** None.

**For Phase 2:** 1. `permissionsCheck(cwd, plans, {env, now})` in plugin/lib/permissions.mjs returns `rules` (deduped, never blanket) and `localFile.path` (repo root via --git-common-dir); `allow` should recompute it and merge `rules` — `repositoryLayout(cwd)` gives root, gitDir and commonDir for `info/exclude`.
2. markdown.mjs's `atomicWrite` stats the target, so creating `.claude/settings.local.json` needs a plain mkdir+write first.
3. Tests build a sandbox with HOME, ESQ_TEST_MANAGED_DIR (NODE_ENV=test) and a git repo; reuse `sandbox()`/`snapshot()` in tests/cli/permissions.test.mjs. The summary sentence is what advance/autopilot print verbatim — its shapes are pinned by regex in the tests.

### Phase 2 — completed 2026-12-13

**Plan committed at:** e4bab15

**Commits:** 767b6c5, 2c98150, 59acc38, 152b52e

**Verified:** 152b52e11bd38ce245889f45aa3096986a0eb624
- `./scripts/audit.sh`

**What got built:** `esq permissions allow [<plan>…]` recomputes the reading and merges exactly its rules into an untracked, git-excluded .claude/settings.local.json; /esq:advance announces the reading and asks Write the rules / Run anyway / Stop in its one round; /esq:autopilot and /esq:converge run directly carry the summary and the block to paste in their bound line; the README says what the walk checks and what it may write.

**Verification:**
- (auto) ./scripts/audit.sh — Clean, 7 checks (structure, package, no push, conformance, version, bounded runner, product suites) in 29 s; product suites include tests/cli/permissions.test.mjs, 22 pass (7 new allow tests: entries and keys kept with exactly the reading's rules added, second run byte-identical, absent .claude/ created and info/exclude written once, already-ignored file not excluded, malformed and tracked files refused byte-identical, deny/ask-matched rules never added)
- (mutation) tracked-file refusal and exclude write each seen red once under a deliberate mutation, source restored

**Decided for you:**
- architecture: `allow`'s `findings` carries only refusals (nothing written); the reading's own findings about other scopes are not repeated, so a skill reads any finding as the write did not happen — undo: append reading.findings in permissionsAllow in plugin/lib/permissions.mjs
- design: on **Stop**, /esq:advance still acts on the round's other answers (an accepted grill runs, a pick is recorded) before ending, since the user is present — undo: change point 5 of "Then act on each answer" in plugin/skills/advance/SKILL.md

**Surprises / decisions made during execution:** - `allow` returns `kept` as the count of existing `permissions.allow` entries (the plan named the field, not its shape).
- The dedup of rules already present is defensive: the recomputed reading never lists a rule the file already covers, so a mutation removing it stays green; the second-run test proves the observable no-op.
- An apostrophe in the new usage text broke cli.mjs at load (single-quoted string); reworded, recorded as a fact.

**Backlog candidates:** None.

**For Phase 3:** Last phase. B-242 left Planned: its Done-looks-like live walk (a scratch project in default mode, the question asked, the pick written, the night unprompted) is model behavior the plan itself names unproved; the CLI write and matching are proved by tests.
