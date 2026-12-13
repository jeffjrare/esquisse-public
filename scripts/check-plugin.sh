#!/usr/bin/env bash
# Validate the Claude Code plugin and the migration invariants around its skills.
#
# Usage: scripts/check-plugin.sh [root] [claude-bound-s]
#
# THE CLAUDE BOUND. Each `claude plugin validate` call runs under GNU
# `timeout --kill-after=5 <bound>`, 60 s by default: the validator reads a local
# directory and touches no network, so 60 s (the decided bound — see
# docs/plans/2026-08-19-bounded-audit-subprocesses.md) is a hang, never a slow
# run. rc 124 becomes a finding `claude plugin validate timed out after <bound>s`
# — red, exit 1, never a warning — worded like scripts/check-bounded.sh's so the
# reader classifies it the same way (re-run the command directly, outside the
# audit's child process, to tell a sandbox limit from a defect). The bound is the
# second positional argument, never an environment variable: only the guard
# (scripts/test-plugin-guards.sh) passes `1`, to prove the hang fires, and
# nothing else has a reason to vary it.

set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2

ROOT="${1:-plugin}"
CLAUDE_BOUND="${2:-60}"
case "$CLAUDE_BOUND" in
  ''|*[!0-9]*|0) printf 'check-plugin.sh: claude bound must be a positive integer of seconds, got %s\n' "$CLAUDE_BOUND" >&2; exit 2 ;;
esac
PLUGIN="$ROOT/.claude-plugin/plugin.json"
SKILLS="$ROOT/skills"
HOOKS="$ROOT/hooks/hooks.json"
fails=0

fail() { printf '  ✗ %s\n' "$1"; fails=$((fails + 1)); }

[[ -f "$PLUGIN" ]] || { printf 'plugin manifest is missing: %s\n' "$PLUGIN" >&2; exit 2; }
[[ -d "$SKILLS" ]] || { printf 'skills directory is missing: %s\n' "$SKILLS" >&2; exit 2; }
[[ -x "$ROOT/bin/esq" ]] || fail 'plugin/bin/esq is missing or not executable'
[[ -f "$ROOT/lib/cli.mjs" && -f "$ROOT/lib/markdown.mjs" && -f "$ROOT/lib/expertise.mjs" ]] || fail 'CLI library files are missing'
node --check "$ROOT/lib/cli.mjs" >/dev/null 2>&1 || fail 'CLI syntax validation failed'
[[ -f "$HOOKS" ]] || fail 'plugin/hooks/hooks.json is missing'
for script in hook-io protect-installed session-expertise validate-stop record-agent-telemetry record-session-telemetry; do
  file="$ROOT/scripts/$script.mjs"
  [[ -f "$file" ]] || { fail "plugin/scripts/$script.mjs is missing"; continue; }
  node --check "$file" >/dev/null 2>&1 || fail "hook script syntax failed: $script.mjs"
done
if [[ -f "$HOOKS" ]]; then
  node -e 'const h=JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).hooks; if (!h?.SessionStart || !h?.PreToolUse || !h?.PostToolUse || !h?.Stop || !h?.SubagentStop || !h?.SessionEnd) process.exit(1)' "$HOOKS" \
    || fail 'hooks.json does not register SessionStart, PreToolUse, PostToolUse, Stop, SubagentStop and SessionEnd'
fi

# Runs `claude --bare "$@"` under the bound, with stdin from /dev/null. `--bare` is
# mandatory, not a tuning knob: a plugin-management subprocess needs no interactive
# runtime, and one measured on 2026-09-10 sat through a full 180 s bound before
# printing "Checking for updates" while the same command with `--bare` returned in
# 0.52 s. The boundary proven there is Claude Code's normal bootstrap, not the plugin
# subsystem being called — which is why the flag rides every governed call rather than
# one of them.
#
# `</dev/null` IS THE SECOND HALF, AND THE CARRIER OWNS IT. Measured the same day: the
# same bare `plugin update` that inherited this shell's interactive terminal on stdin
# sat through its full 180 s bound with nothing printed, while the identical command
# with `</dev/null` completed in 0.50 s. What is proven is the boundary, not a cause —
# normal stdin inheritance hangs, /dev/null completes; which subsystem waits on the
# descriptor is not established and is not claimed here. The redirection therefore
# lives on the subprocess this script spawns, never in a caller's memory: no maintainer
# and no audit has to remember to add it. scripts/test-plugin-guards.sh runs this
# script against a stub `claude` that reads stdin before continuing, over a stdin that
# never reaches EOF, and injects the redirection's removal.
#
# rc 124 is the bound firing, 137 the bound firing on a child that ignored TERM
# (--kill-after sent KILL) — both are the hang. A 137 that arrives before the bound
# is an outside KILL (OOM killer, sandbox policy), not a hang,
# so callers time the call (SECONDS) and only read 137 as the hang once elapsed >= bound.
claude_bounded() { timeout --kill-after=5 "$CLAUDE_BOUND" claude --bare "$@" </dev/null; }
hung="timed out after ${CLAUDE_BOUND}s — a hang, not a validator failure; run the command directly outside the audit to tell a sandbox limit from a defect"
# claude_hung <rc> <elapsed> — true when the run was the bound firing, not the command failing.
claude_hung() { [[ "$1" -eq 124 ]] || { [[ "$1" -eq 137 && "$2" -ge "$CLAUDE_BOUND" ]]; }; }

if ! command -v timeout >/dev/null 2>&1; then
  # macOS ships no `timeout`; failing loud beats running the validator unbounded.
  printf 'check-plugin.sh: GNU timeout not found — install coreutils\n' >&2; exit 2
elif command -v claude >/dev/null 2>&1; then
  # --json so a strict failure is read by its fields: the one warning the validator gives on
  # `path: "bin"` says claude.ai would refuse the package, a host esq does not ship to (it
  # installs through its marketplace into Claude Code, which loads bin/). Every error, and
  # every other warning, still fails; output that does not parse fails whole.
  SECONDS=0; out=$(claude_bounded plugin validate --strict --json "$ROOT" 2>&1); rc=$?; elapsed=$SECONDS
  if claude_hung "$rc" "$elapsed"; then fail "claude plugin validate --strict $ROOT $hung"
  elif [[ "$rc" -ne 0 ]]; then
    left=$(printf '%s' "$out" | node -e '
      let r; try { r = JSON.parse(require("node:fs").readFileSync(0, "utf8")); } catch { process.exit(2); }
      const out = []; let skipped = 0;
      for (const e of [r.manifest, ...(r.contents || [])].filter(Boolean)) {
        for (const x of e.errors || []) out.push(`error ${x.path}: ${x.message}`);
        for (const x of e.warnings || []) if (x.path === "bin") skipped++; else out.push(`warning ${x.path}: ${x.message}`);
      }
      if (!out.length && !skipped) process.exit(2);
      console.log(out.join("\n"));' 2>/dev/null); prc=$?
    if [[ "$prc" -ne 0 ]]; then fail "Claude plugin validator rejected the package: $out"
    elif [[ -n "$left" ]]; then fail "Claude plugin validator rejected the package: $left"; fi
  fi
  if [[ "$ROOT" == plugin && -f .claude-plugin/marketplace.json ]]; then
    SECONDS=0; out=$(claude_bounded plugin validate --strict . 2>&1); rc=$?; elapsed=$SECONDS
    if claude_hung "$rc" "$elapsed"; then fail "claude plugin validate --strict . $hung"
    elif [[ "$rc" -ne 0 ]]; then fail "Claude marketplace validator rejected distribution: $out"; fi
  fi
else
  fail 'Claude Code is unavailable; the official plugin validator did not run'
fi

# No count and no line cap: a number in a guard is a number to renumber, and
# an entrypoint's length is a readability judgment (docs/AUDIT.md's pass), not
# a defect a script can recognize. What is checked is the frontmatter contract
# the harness actually reads.
count=$(find "$SKILLS" -mindepth 2 -maxdepth 2 -name SKILL.md | wc -l)
[[ "$count" -gt 0 ]] || fail "no skill found under $SKILLS"

for file in "$SKILLS"/*/SKILL.md; do
  [[ -f "$file" ]] || continue
  name=$(basename "$(dirname "$file")")
  grep -qF "name: $name" "$file" || fail "$name has no stable frontmatter name"
  # The unattended trio's subagents invoke the first seven via the Skill tool — roadmap for
  # /esq:advance's bare refresh only — and ui and grill run when the user asks for them in
  # the conversation, harvest when /esq:advance delegates a new project's intake to it; autopilot, converge and land run in /esq:advance's own session on every
  # plan it carries (written by the run, named by the user's targets, or taken from Now/Next); the harness offers no flag that permits explicit invocation while blocking
  # implicit (verified against the docs 2026-08-18) — so their guard is the in-body mandate
  # refusal instead.
  if [[ " build check review fix work plan roadmap ui grill harvest autopilot converge land " == *" $name "* ]]; then
    grep -qF 'disable-model-invocation' "$file" && fail "$name is orchestrator-invoked; the flag would break the unattended trio"
    grep -qF 'No mandate, no run.' "$file" || fail "$name is model-invocable but carries no in-body mandate guard"
  else
    grep -qF 'disable-model-invocation: true' "$file" || fail "$name can be invoked implicitly"
  fi
  grep -qE '^model: (sonnet|opus|haiku|inherit)$' "$file" || fail "$name has no supported model selection"
  grep -qE '^effort: (low|medium|high|xhigh|max)$' "$file" || fail "$name has no effort selection"
  if [[ "$name" != status ]]; then
    grep -qF '$ARGUMENTS' "$file" || fail "$name does not consume invocation arguments"
    grep -qF '$0' "$file" || fail "$name does not expose positional arguments"
  fi
done

# Expertise modules: plain files under expertise/, never registered as skills. Each is read by
# the CLI's own parser in one node pass, so the gate refuses exactly what `esq expertise match`
# would put in `unread`, plus the two frontmatter facts the parser does not judge: the name is
# the file stem and the description, which a session hears, stays within 460 characters.
modules=0
if [[ -d "$ROOT/expertise" ]]; then
  modules=$(find "$ROOT/expertise" -maxdepth 1 -name '*.md' -type f | wc -l)
  if [[ -f "$ROOT/lib/expertise.mjs" ]]; then
    while IFS= read -r line; do [[ -n "$line" ]] && fail "$line"; done < <(node --input-type=module -e '
      const [lib, dir] = process.argv.slice(1);
      const { EXPERTISE_DESCRIPTION_MAX, readExpertiseCatalog } = await import(new URL(`file://${lib}`));
      for (const module of await readExpertiseCatalog(dir)) {
        const name = module.id.slice(4);
        if (module.reason) { console.log(`expertise module ${name}: ${module.reason}`); continue; }
        if (module.description.length > EXPERTISE_DESCRIPTION_MAX) console.log(`expertise module ${name}: description is ${module.description.length} characters, over ${EXPERTISE_DESCRIPTION_MAX}`);
      }' "$(cd "$ROOT/lib" && pwd)/expertise.mjs" "$(cd "$ROOT/expertise" && pwd)" 2>&1 || echo 'the expertise module check could not run')
  fi
fi

forked=$(grep -RlF 'context: fork' "$SKILLS" --include=SKILL.md 2>/dev/null || true)
[[ -z "$forked" ]] || fail "context: fork is present without a completed runtime proof: $forked"

if [[ "$fails" -eq 0 ]]; then
  printf 'plugin, embedded CLI, native hooks, %d skills and %d expertise modules validate\n' "$count" "$modules"
  exit 0
fi
printf '%d plugin finding(s).\n' "$fails"
exit 1
