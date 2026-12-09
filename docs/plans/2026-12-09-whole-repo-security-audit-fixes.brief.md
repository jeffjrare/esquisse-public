# Fixes brief: Security audit of the whole codebase as a mode of /esq:review

Source: /esq:review on whole-repo-security-audit, 2026-12-09
Reviewed at: 19a2940

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A user whose over-budget file changes between audit runs loses part of it for good: the `<group>:<file path>:<line>` resume token is applied to the new HEAD as-is, so when 500 lines above the saved line 2001 are deleted, the unread lines now at 1501–2000 are skipped and the resume row is closed as covered — `plugin/skills/review/references/security-audit.md:32` — fix: after "resumes that one file from that line", add ", or from line 1 when `git diff --quiet <audited> <head> -- <file path>` shows the file changed since the row's audited commit" — verify: `grep -n "from line 1 when" plugin/skills/review/references/security-audit.md`

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
