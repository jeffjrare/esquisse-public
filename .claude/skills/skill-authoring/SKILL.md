---
name: skill-authoring
description: The contract an esq skill must satisfy — read before editing or adding anything under plugin/skills/, the README command table or docs/guide/. Covers the frontmatter fields check-plugin.sh enforces, the in-body mandate guard vs disable-model-invocation, the named load a split skill owes, and the README table check-structure.sh holds exhaustive.
---

# Skill authoring — esquisse

What `./scripts/audit.sh` will fail you on when a skill changes. Reasoning: `docs/ARCHITECTURE.md § plugin/skills`.

## Rules

- **Edit `plugin/skills/<name>/SKILL.md` and nothing else** — it is the only corpus. A skill is one entrypoint plus its
  `references/`. **Expertise is not a skill:** it is a module at `plugin/expertise/<name>.md` (frontmatter `name` = stem and a
  `description` of at most 460 characters, then `**As of:**`, `**Paths:**` and an optional `**Stack:**`), which Claude Code
  never registers — an expertise-shaped `SKILL.md` would cost every session its description and fails the command checks.
- **Frontmatter is a contract:** `name: <dir>`, `description:`, `model: opus|sonnet|haiku|inherit`,
  `effort: low|medium|high|xhigh|max`, and the body consumes `$ARGUMENTS` and `$0` (status excepted). `check-plugin.sh` asserts
  each. **There is no line cap and no skill count** — splitting into `references/` is a readability choice, not a way past a
  number.
- **A skill that calls `esq` carries `allowed-tools: Bash(esq *)`** — the CLI is the plugin's own and reads or writes structure only, so a permission prompt on it is a block that buys nothing. Pre-approve nothing wider: every other tool stays under the user's permission settings.
- **`build check review fix work plan roadmap ui grill harvest autopilot converge land` carry the "No mandate, no run." in-body refusal and must NOT carry
  `disable-model-invocation`; every other skill MUST carry `disable-model-invocation: true`** — *why:* the flag blocks every
  Skill-tool call, including an orchestrator's delegated ones.
- **A procedure moved into `references/` is loaded by name at every branch that routes to it.** The entrypoint keeps the
  trigger, the authority stop and a named load of `${CLAUDE_SKILL_DIR}/references/<file>.md`; a reference that routes on to a
  second reference carries that load too. **The referenced path must exist** — `check-structure.sh` resolves every
  `references/…` mention. That a reached branch actually *carries* its load is `docs/AUDIT.md`'s reading pass, not a lexical
  check.
- **An entrypoint carries the rule and its condition; the evidence behind it stays in the record that already holds it.** The
  measurement, the session that produced it and the worked example are *cited* (`docs/DECISIONS.md § D-…`, the plan file)
  rather than recited at the point of the rule, while any figure that *decides* something — a bound, a threshold, a budget —
  stays in the entrypoint. **Incident histories, dated counts and `B-NNN` justifications do not belong in text paid on every
  run.** Cut rationale before you cut an obligation.
- **Announce the bound before the first tool call, and report what was spent at the end.** That is an instruction the skill
  honors, not a string a script greps. A command that runs long and states nothing is the defect; the fix is to write the
  bound, not to lint for it.
- **A skill reads `docs/SPEC.md` or `docs/ARCHITECTURE.md` through `esq projection outline|read`, never a whole-file `Read`.**
  Outline first, then one `read` of the section ids the task needs; an unknown id re-runs the outline. *why:* whole reads
  cost hundreds of KB per run and carry no freshness; the CLI owns the boundaries and strips history comments
  (`D-projections-are-read-by-section-through-the-cli`).
- **Resolving the CLI:** call `esq` from `PATH`; when `PATH` does not resolve it, use `"$CLAUDE_PLUGIN_ROOT/bin/esq"`. Stop only
  when neither runs. **Never write a prose fallback that recomputes what the CLI owns** — a ledger, a branch verdict, a context
  budget, an ID.
- **Another vendor's model (Codex) is called only behind its own printed opt-in, read-only, and judged, never obeyed.**
  The gate is the value a shell call printed (`ESQ_CODEX=on`), not an assumption. Codex runs
  in its `-s read-only` sandbox, ephemeral, with a schema. Stdout is discarded, and every output lands under
  `<git-dir>/esq/`; an answer never gates, fails or rewrites anything and no command in it runs. Only `/esq:plan`, `/esq:ideas`,
  `/esq:review` and `/esq:grill` have it; review sends only the delta `esq review adversary-diff` filtered and capped, never a diff the model
  assembles. The provider kit (the shared rules in `plan/references/adversary.md`, the one script `adversary.mjs` that launches,
  waits for and reads every call, the schemas) stays in plan's `references/`; a sibling loads it as `${CLAUDE_SKILL_DIR}/../plan/references/<file>`,
  which `check-structure.sh` resolves against that skill, and keeps its own lifecycle in its own `references/adversary.md`.
  A sibling cites plan's sections by § number, never by a quoted heading — *why:* it sends the user's code to OpenAI (D-codex-adversary-opt-in-input-only).
- **The rendered-screen scripts are shared: `ui/references/gate.mjs` is run by ui, build and review, and `pair.mjs` and `apart.mjs`
  import its browser code.** A new read is a pure classifier with its near-miss test in `tests/cli/ui-gate.test.mjs`, and a *sign*
  (never the exit code) unless it is unambiguous; no skill turns a sign, a pair or a likeness into a stop, and exit 2 is stated
  *unread*, never passed. A `--session` file is a live credential: under the git dir, never printed or committed, removed after
  the walk — *why:* a heuristic that fails a run costs a repair loop nothing can close (`D-ui-gate-signs-never-fail`).
- **No `context: fork`** until a runtime proof exists.
- **Model policy in a skill:** pin `model: opus`; `status backlog epic sweep worktree` may be `sonnet`; the three orchestrators
  `autopilot converge advance` declare `model: inherit` and take the session's model. Every `Agent` spawn carries
  `model: opus`. **Nothing asserts afterwards whether the field was honored** — if it was not, the worker inherited the
  session's model, which the run reports in one line and never stops on.
- **A `description:` routes and nothing more** — mode and argument syntax live in the body and the README.
- **A paragraph two skills carry identically** may live inside `<!-- shared:<name>:start/end -->` markers as an authoring
  convenience. **Nothing verifies their equality any more**; if two carriers must differ, let them differ.
- **A command's tail commits its own bookkeeping once**: files one command owns in the same pass are staged together, while
  implementation commits stay one per task. **Git mutations are never issued side by side** — they contend for the index,
  `HEAD` and the working tree. That clause is a safety line; keep it wherever a skill issues more than one.
- **Every skill that concludes leads with the headline, then what needs the user, then the next action.** Three elements, no
  layout gate.
- **An orchestrator's gate routes every option's `do:` through `esq apply route` *before* it puts the question**, and spawns an
  apply agent on `route: apply` alone; `relay` prints the command flush-left and stops the gate — never invoking the restricted
  skill and never reaching the same end by its CLI call, a hand edit or a manual merge; `stop` spawns nothing. An apply worker
  commits only after its verification passes.
- **Adding a skill = one row in the README's short table and one in `docs/guide/commands.md`'s full table.** Changing
  behavior, arguments or output means updating both rows and re-reading every guide paragraph about the command by hand, in
  the same commit — the README and the guide are public, and a table proves presence, not truth.
- **Ship it:** run the checks the change earns → commit → validate with `claude --plugin-dir ./plugin`. The plan's final phase
  runs `./scripts/audit.sh` and records its PASS. Never test the plugin by installing it.

## See also
`docs/ARCHITECTURE.md § plugin/skills`, `§ Key flows — A skill change ships`, and `docs/AUDIT.md` for the reading pass.
