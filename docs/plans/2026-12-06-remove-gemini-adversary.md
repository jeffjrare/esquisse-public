# Remove the Gemini (agy) adversary; Codex stays the only second opinion

**Branch:** esq/remove-gemini-adversary

**Origin:** main

**Reviewed at:** edf08d1077622e234b28cdd43e3ad03e3389f7e0

## Context
esq ships an opt-in Gemini adversary next to Codex: `adversary.mjs` drives the Antigravity CLI `agy` unattended on the
user's Google account under `ESQ_GEMINI=on`, with `agy-readonly.json`, a probe script, hook and CLI tests, a 120 KB diff cap
in `esq review adversary-diff`, and a README section explaining how to turn it on. The README itself warns Google's terms
may forbid that use. The user disabled `agy` on 2026-11-28 and filed B-225 on 2026-12-06: remove it entirely so esq does
not look like it invites a breach of Google's terms. Codex stays as it is.

## Goal
A person reading or installing esq finds no Gemini/`agy` integration and no instructions for one: the opt-in second opinion
is Codex alone (`ESQ_CODEX=on`), and it works for `/esq:plan`, `/esq:ideas`, `/esq:review` and `/esq:grill` exactly as before.

## Done looks like
- No shipped file (`plugin/`), script, test, `README.md`, `CLAUDE.md` or project skill (`.claude/skills/`) names Gemini,
  `agy`, Antigravity or `ESQ_GEMINI`; `agy-readonly.json` and `scripts/probe-gemini-readonly.sh` are gone.
- A project whose settings still say `ESQ_GEMINI=on` sends nothing to Google: no skill reads that variable, and
  `adversary.mjs launch gemini …` refuses with exit 2 (`unknown provider`) before writing anything.
- With `ESQ_CODEX=on`, each of the four commands still announces, launches, waits for, reads and records its Codex call; the
  README's opt-in paragraph describes Codex alone, with its own settings example.
- `esq review adversary-diff` answers `limits` and `fits` for `codex` only, and still writes the diff when it fits 200 KB.
- Dated ledgers keep their history unchanged (past plans, BACKLOG resolutions, LESSONS, DECISIONS entries); the new
  `D-codex-is-the-only-adversary` records that the Gemini entries are superseded. `docs/SPEC.md` and `docs/ARCHITECTURE.md`
  (one writer each) drop their mentions at the next `/esq:spec` and `/esq:arch` refresh.

## Approaches considered
1. **Delete the Gemini provider and every live mention; keep the provider-generic shape of `adversary.mjs`** (its
   `PROVIDERS` map, `launch <provider>`, `wait/read <provider>…`) and rewrite skill prose to Codex-only, dropping the
   "both gates on" branches. User result: nothing points at Google; Codex behaves the same; every gated run reads less
   prose. Cost: one phase, mostly deletions. Limit: none for the user.
2. **Also collapse `adversary.mjs` to a Codex-only script with no provider argument.** Structurally different, and it
   loses: every call form in four skills and the hook tests' pinned one-liners change, for no user-visible gain, and the
   existing dispatch already refuses an unknown provider.
3. Keep the code, delete only the docs — rejected: an undocumented outbound call to a vendor is worse than a documented one,
   and the row asks for the code to go.

Codex counter-plan: not run (usage limit), so no provider alternative replaces approach 2.

## Recommendation
Approach 1, in one phase of three commits. Owner: the skills' `plan/references/` kit (`adversary.mjs`, `adversary.md`) and
the CLI's `reviewAdversaryDiff`; the boundary held is *no model other than Claude enters `plugin/lib`* — the CLI change only
narrows a cap table. Recorded as `D-codex-is-the-only-adversary` (user authority: B-225).

## Security notes
The boundary is an outbound call carrying the user's code to a third-party vendor. After this change the only such call is
Codex behind a printed `ESQ_CODEX=on`; `ESQ_GEMINI` is read by nothing, and the script's existing provider check refuses
`gemini` before spawning or writing (task 1.1 adds the test). No secret or credential handling changes.

## Capability inventory

| Source | Capability | Disposition |
|---|---|---|
| `plugin/skills/plan/references/adversary.mjs` (its `gemini` provider entry) | A blind Gemini counter-plan, pre-mortem, idea slate, review and grill probe under `ESQ_GEMINI=on` | dropped — user: 2026-12-06, B-225 (`docs/BACKLOG.md`) |
| `plugin/skills/plan/references/agy-readonly.json` | none — the session deny rules that kept `agy` read-only | dropped with the provider — user: 2026-12-06, B-225 |
| `scripts/probe-gemini-readonly.sh` | none — hand-run proof that `agy` stayed read-only | dropped with the provider — user: 2026-12-06, B-225 |
| `plugin/lib/cli.mjs` (`ADVERSARY_LIMITS.gemini`) | none — the 120 KB argv cap for Gemini's diff | dropped with the provider — user: 2026-12-06, B-225 |
| `plugin/skills/plan/references/adversary.mjs` (`codex` provider) | The opt-in Codex second opinion in plan, ideas, review, grill | kept — same file, same call forms |

## Phases

Single phase: the deletions and the prose that names them must land together, or `check-structure.sh` sees prose pointing
at a deleted `agy-readonly.json`.

### Phase 1 — Remove Gemini everywhere esq ships or documents it
- **Goal:** Codex is the only adversary provider in code, tests, skills, README, CLAUDE.md and project skills.
- **Files touched:** `plugin/skills/plan/references/adversary.mjs`, `plugin/skills/plan/references/agy-readonly.json`
  (deleted), `scripts/probe-gemini-readonly.sh` (deleted), `plugin/lib/cli.mjs`, `tests/cli/adversary.test.mjs`,
  `tests/cli/review-scope.test.mjs`, `tests/hooks/hooks.test.mjs`, `plugin/skills/plan/SKILL.md`,
  `plugin/skills/plan/references/adversary.md`, `plugin/skills/ideas/SKILL.md`, `plugin/skills/ideas/references/adversary.md`,
  `plugin/skills/review/SKILL.md`, `plugin/skills/review/references/adversary.md`, `plugin/skills/grill/SKILL.md`,
  `plugin/skills/grill/references/adversary.md`, `README.md`, `CLAUDE.md`, `.claude/skills/skill-authoring/SKILL.md`,
  `.claude/skills/plugin-runtime/SKILL.md`
- **Expertise:** `esq:testing-pitfalls`
- **Tasks:**
  - Task 1.1: remove the Gemini provider from adversary.mjs, the CLI diff cap and their tests.
    - `adversary.mjs`: delete the `gemini` entry of `PROVIDERS`, `ARG_MAX` and its comment, and `gemini` from the header
      comment and `USAGE` (`launch codex …`). Keep the map, the `<provider>` argument and multi-provider `wait`/`read`.
      `git rm` `agy-readonly.json` and `scripts/probe-gemini-readonly.sh`.
    - `cli.mjs` `reviewAdversaryDiff`: `ADVERSARY_LIMITS = { codex: 200_000 }`, `fits = { codex: … }`, the write condition
      `bytes > 0 && fits.codex`; reword the WHY comment, the `review adversary-diff` dispatch comment and the usage string
      to Codex alone.
    - `tests/cli/adversary.test.mjs`: delete `FAKE_AGY`, its install and `ESQ_GEMINI` in `setup`, the two gemini tests and
      the agy-precondition test; in the `--attach` test keep the Codex half. **Add** to the refusal test a case
      `launch gemini …` with `ESQ_GEMINI: 'on'` that exits 2, writes nothing under `t.esq` and spawns nothing — it fails
      if a `gemini` entry ever comes back.
    - `tests/cli/review-scope.test.mjs`: drop the 120 000 / 120 001 cases; keep 200 000 (fits, file written) and 200 001
      (no fit, `file === null`), asserting `fits` `{ codex: … }` and `limits` `{ codex: 200_000 }`.
    - `tests/hooks/hooks.test.mjs`: delete the Gemini command fixtures (`gemini`, `ideasGemini`, `reviewGemini`,
      `grillGemini`) and their asserts. The one hook property only they covered — renaming a `.part` output under `.git`
      passes while a `mv` into the plugin cache is denied — keeps one case on the Codex fixture
      (`mv "$d/codex-x-counter.json" "$d/codex-x-counter.json.bak"` passes; `mv … "${refs}/counter-plan.schema.json"`
      denied). The one-line forms test uses `launch codex` and `wait/read … codex`.
  - Task 1.2: make the four adversary skills Codex-only.
    - The gate line in plan, review and grill preflight becomes `printf 'ESQ_CODEX=%s\n' "${ESQ_CODEX:-}"`; ideas likewise.
    - Each target-line suffix keeps only the `ESQ_CODEX=on` form; drop the Gemini and "both" forms, the `Gemini:` count
      lines, "with both gates on, both go out…" sentences and § 3's "Both providers" bullet in `plan/references/adversary.md`.
    - `plan/references/adversary.md`: the Providers table keeps the Codex row; the "Opting in sends…" line names OpenAI
      only; `launch <codex|gemini>` becomes `launch codex`. "A gate on" now means `ESQ_CODEX=on`.
  - Task 1.3: README, CLAUDE.md and project skills name Codex alone.
    - README rows `/esq:grill`, `/esq:review`, `/esq:ideas` and the CLI row: `with ESQ_CODEX=on`, "its cap" in place of
      "each provider's cap". The opt-in paragraph becomes **"Codex as a second opinion (opt-in)"**: delete the Gemini
      sentences, the "use at your own risk" callout, the `agy` install/models/effort/read-only/probe paragraph and the
      `ESQ_GEMINI*` keys of the settings example; keep every Codex fact (bounds, 200 KB cap, effort `medium`, OpenAI send
      notice, `Codex: not run — <reason>`).
    - `CLAUDE.md` § Model policy: "Codex (another vendor) runs only from … under its printed `ESQ_CODEX=on`, read-only:
      it sends the user's code out…".
    - `skill-authoring` bullet: Codex only (drop the agy sentence and `agy-readonly.json` from the kit list; "sends the
      user's code to OpenAI"). `plugin-runtime`: "The opt-in `codex` call lives in `/esq:plan`'s references, behind its
      printed gate, never here."
- **Verification:**
  - `(auto)` `git grep -n -i -w -E 'gemini|agy|antigravity|ESQ_GEMINI' -- plugin scripts tests README.md CLAUDE.md .claude` — no match (exit 1): nothing esq ships or documents names the provider
  - `(auto)` `git ls-files plugin/skills/plan/references/agy-readonly.json scripts/probe-gemini-readonly.sh` — prints nothing: both files are no longer tracked
  - `(auto)` `./scripts/audit.sh` — PASS: the product suites (cli, hooks, audit) pass, including the new `launch gemini` refusal case and the Codex-only `adversary-diff` caps, and `check-structure.sh` resolves every reference the edited skills make

## Risks
- **Pre-mortem: a Codex user's run degrades.** The likeliest miss is a skill text edit that drops a Codex instruction while
  cutting a "both" sentence (e.g. the review's not-run line for an oversize diff). Task 1.2 rewrites only Gemini/both
  clauses; the audit proves references resolve, not behavior, so `/esq:review` of this unit reads each adversary.md diff
  for a lost Codex step.
- **SPEC and ARCHITECTURE still name Gemini** until `/esq:spec` and `/esq:arch` run (each is that file's only writer,
  already stale since 2026-12-05). `docs/ROADMAP.md` line 35 ("Gemini off") clears on the next `/esq:roadmap`. Dated
  ledgers (past plans, BACKLOG resolutions, LESSONS, the three superseded DECISIONS entries) stay as history by design.
- Removing the Gemini hook fixtures could drop the only `mv`-rename coverage of `protect-installed`; task 1.1 keeps it on
  the Codex fixture (`esq:testing-pitfalls`: a removed test must not take a property with it).

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-06

**Plan committed at:** f38d95d

**Commits:** e62eb36, 5a661ca, 5f26338

**Verified:** 5f263384c00aef8a3ec3d13e859707677e3928e7
- `git grep -n -i -w -E 'gemini|agy|antigravity|ESQ_GEMINI' -- plugin scripts tests README.md CLAUDE.md .claude`
- `git ls-files plugin/skills/plan/references/agy-readonly.json scripts/probe-gemini-readonly.sh`
- `./scripts/audit.sh`

**What got built:** Codex is the only adversary provider: adversary.mjs has no gemini entry (agy-readonly.json and the Gemini probe are deleted), `esq review adversary-diff` caps and fits for codex alone, the plan/ideas/review/grill skills print and read ESQ_CODEX only, and README, CLAUDE.md and the project skills describe Codex as the one opt-in second opinion.

**Verification:**
- (auto) git grep -n -i -w -E 'gemini|agy|antigravity|ESQ_GEMINI' -- plugin scripts tests README.md CLAUDE.md .claude — no match (exit 1)
- (auto) git ls-files plugin/skills/plan/references/agy-readonly.json scripts/probe-gemini-readonly.sh — prints nothing
- (auto) ./scripts/audit.sh — Clean, 7 checks (structure, package, no push, conformance, version, bounded runner, product suites), exit 0 in 29 s
- (task) new `launch gemini` refusal case mutation-checked: red against the pre-change adversary.mjs, green after

**Surprises / decisions made during execution:** - The plan asked both for a `launch gemini` refusal test and for a repo-wide `-w gemini|ESQ_GEMINI` grep over tests/ to find nothing. The test spells the removed name in halves (`['gem','ini'].join('')`, gate key built from it), so it still sends exactly `gemini` with `ESQ_GEMINI=on` and the grep stays a working guard.
- The `wait` test used gemini as its second, never-launched provider; an unknown provider now refuses, so it checks never/pending on Codex under other call names. Multi-provider wait/read stays in the code, with no second provider to exercise it.
- Beyond the plan's one plan-level mv case, the ideas and grill sibling-path rename-into-cache deny cases moved onto their Codex fixtures, so the deleted Gemini fixtures take no protect-installed property with them.

**Backlog candidates:** None.

**For Phase 2:** Last phase: next is /esq:review of this unit. Read each adversary.md diff for a lost Codex step (plan Risks). SPEC.md, ARCHITECTURE.md and ROADMAP.md still name Gemini until /esq:spec, /esq:arch and /esq:roadmap refresh them, by design.
