# Fixes brief: Security audit of the whole codebase as a mode of /esq:review

Source: /esq:review on whole-repo-security-audit, 2026-12-09
Reviewed at: 0f49f0b

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A user whose first group holds a single file larger than 250 KB by itself (a monolithic routes or generated resolver file) still never gets it audited: § 4 now cuts an oversize directory file by file, but a file that alone exceeds the budget fits nothing, is filed as the same `<group>:<file path>` token, and every resumed run re-files it unread — the loop a9775f6 meant to close, and its "so every run reads at least one file" is false for that tree — `plugin/skills/review/references/security-audit.md:40` — fix: after "its unread files recorded as `<group>:<file path>` tokens", add "; a file that alone exceeds the budget is read by line slices while they fit, its unread rest recorded as a `<group>:<file path>:<first unread line>` token" — verify: `grep -n "first unread line" plugin/skills/review/references/security-audit.md`

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
