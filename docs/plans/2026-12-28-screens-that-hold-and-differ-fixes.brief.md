# Fixes brief: Screens that hold real data, welcome a newcomer, and come from two real choices

Source: /esq:review on screens-that-hold-and-differ, 2026-12-28
Reviewed at: 9d7b859

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- Text inside a scrolling panel is never held against the boxes around that panel, so on an app shell (`overflow: hidden`) whose `main` scrolls by itself and is wider than the screen, a long value is cut out of reach and the gate answers `pass` with no sign and nothing unresolved: the build then logs the worst-case data as holding (repeats L-bde8b079bc) — `plugin/skills/ui/references/gate.mjs:245` — fix: in `leaves()`, drop `scrolls`; at a box whose `clip[axis]` is `'scroll'`, return null when the line lies wholly outside its `inner` on that axis (scrolling reaches it), else clamp `line[start]`/`line[end]` to `inner` and `continue`, so what the panel shows is still judged against the boxes further out; add to the `cut-text` test in `tests/cli/ui-gate.test.mjs` the case of a line in a scrolling box wider than the clipping box around it, named once — verify: `node --test tests/cli/ui-gate.test.mjs`, the new case included and seen red without the fix
- `/esq:ui` is told to pass `--session <file>` to `apart.mjs` when today's screen sits behind sign-in, and nothing in that skill says how the file is made or that it is a live credential: on a signed-in app the run either lands on the login page (exit 2, so the two directions are not compared by the script either) or leaves a reusable session on disk with no rule to keep it private, uncommitted and removed — `plugin/skills/ui/SKILL.md:270` — fix: at that `--session <file>`, point to the "Screens behind sign-in" paragraph of `${CLAUDE_SKILL_DIR}/../build/references/ui.md` for how the file is written and its rules (owner-only, never printed or committed), name `<git-dir>/esq/ui.session.json`, removed after the second read whatever happened, and add that when a file cannot carry the sign-in `--today` is left out and said so, so the pair is still read — verify: `./scripts/check-structure.sh && ./scripts/check-plugin.sh`, and `grep -n 'ui.session.json' plugin/skills/ui/SKILL.md` names the line

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
