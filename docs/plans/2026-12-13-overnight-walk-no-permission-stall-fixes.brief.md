# Fixes brief: An overnight walk never stalls on a permission prompt

Source: /esq:review on overnight-walk-no-permission-stall, 2026-12-13
Reviewed at: 8af6549

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A command held by the user's own ask rule still stalls the walk after **Write the rules**, yet advance recommends that pick as if it closes the gap. When every asking command is `ask-rule` (for example `Bash(git commit *)` in the ask list), `rules` is empty and the recommended pick writes nothing. The owner picks it, walks away, and the night waits at the first ask prompt: the B-242 failure again. `check` counts `ask-rule` in `asks`, so `verdict` is `asks`, but advance's permissions question never looks at `status` — `plugin/skills/advance/SKILL.md:176` — fix: in the Permissions bullet, offer **Write the rules** only when `rules` is non-empty (otherwise only **Run anyway (Recommended)** and **Stop**), and when any `commands[].status` is `ask-rule`, end the Write consequence with `— <those commands> still ask: your ask rules win over allow` — verify: `./scripts/audit.sh`
- `splitCompound` cuts at the `&` of a redirection, so an `(auto)` step like `pnpm test 2>&1 | tail -5` becomes `pnpm test 2>`, `1` and `tail -5`. It hands out the junk rules `Bash(pnpm test 2>)` and `Bash(1)`, none of which matches the command Claude Code checks, so the walk still prompts after **Write the rules** — `plugin/lib/permissions.mjs:173` — fix: do not split on `&` when the previous character is `>` or `<` or the next is `>` (covers `2>&1`, `>&2`, `<&3`, `&>`), and add a case to `tests/cli/permissions.test.mjs` asserting that `pnpm test 2>&1 | tail -5` yields the rules `Bash(pnpm test 2>&1)` and `Bash(tail -5)` — verify: `node -e 'import("./plugin/lib/permissions.mjs").then(m=>{const p=m.splitCompound("pnpm test 2>&1 | tail -5");if(JSON.stringify(p)!==JSON.stringify(["pnpm test 2>&1","tail -5"]))process.exit(1)})'`

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
