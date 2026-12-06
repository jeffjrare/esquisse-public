# Fixes brief: Store releases: what each app store has, and the build cut only when the owner asks

Source: /esq:review on store-releases, 2026-12-05
Reviewed at: 5c9ce5b

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A project that keeps its own hand-written `docs/RELEASES.md` (a changelog, no `**Stores:**` line) now fails `esq validate` (`valid: false`, "no **Stores:** field"), the Stop hook blocks once whenever a session edits that file, and `esq release status` exits 2, so `/esq:status`'s first batch and `/esq:land`'s post-merge `[ -f docs/RELEASES.md ] && esq release status --merge …` both error. Intake already treats such a file as foreign by format (Phase 1 decision: "esq's by format, never by name"); `validate` and `status` decide by name alone (reproduced in a scratch repo, 2026-12-05). (repeats L-29df275eef) — `plugin/lib/cli.mjs:6495`, `plugin/lib/releases.mjs:695`, `plugin/lib/intake.mjs:44` — fix: move the `releasesLedger` predicate to `releases.mjs` as one export, import it in `intake.mjs`, and have `validate` and `releaseStatus` treat a `docs/RELEASES.md` that fails it as absent (no finding, `{ledger:false}`); `init` keeps refusing an existing file — verify: `node --test tests/cli/releases.test.mjs` with a new case: a repo whose `docs/RELEASES.md` is `# Releases\n\n## 1.4.0\n- Faster sync\n` answers `validate` deep-equal to `validate(root, {releases:false})` and `esq release status` → `{ledger:false}` exit 0.
- `/esq:release` reads the wrong key for a spilled status: § Status says "When its answer carries `file`, Read that file", but every status answer carries `file: docs/RELEASES.md` and a spill is named `spilled`. Every bare `/esq:release` re-reads the ledger for nothing, and past the 24 KB budget (a batch of a few hundred commits) the spilled answer — the only place the commit lists survive — is never read, so status prints no subjects and § Cut step 1 (which has no spill sentence at all) writes notes without the batch's commits — `plugin/skills/release/SKILL.md:54`, `plugin/skills/release/SKILL.md:85` — fix: line 54 `carries \`file\`` → `carries \`spilled\``, and add the same sentence to Cut step 1 — verify: `grep -n 'carries \`spilled\`' plugin/skills/release/SKILL.md` shows both lines and `grep -c 'carries \`file\`' plugin/skills/release/SKILL.md` answers 0; `scripts/check-plugin.sh plugin`.

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
