# The README sells on its first screen and leads with one entry point

**Branch:** esq/readme-front-door

**Origin:** main

**Reviewed at:** 0515c43317903e004ababc1e3ebcb2434e6c47ba

## Context
`README.md` (643 lines, no image) is where a visitor decides in under a minute whether to install esq. Today the first screen is a principles list (`## What it optimizes for`, lines 9–44); install sits at line 46, the first feature at line 104, and that first feature teaches four commands with `/clear` between them (`plan` → `build` → `review` → `land`) although `/esq:advance` already runs that chain itself. The 24-row `## Commands` table (line 242) and the per-command paragraphs (lines 138–240) come before any proof that esq works. This plan covers roadmap `Now` entry `readme-front-door`: B-216 (first screen sells), B-217 (one entry point, reference lower) and B-215 (a 30-second proof). `scripts/check-structure.sh` § 3 reads `## Commands` and `## Expertise` heading-to-next-`##` and requires every `/esq:<name>` the README cites to exist; nothing else parses the README (`grep README scripts/` checked 2026-12-06). No SPEC behaviour changes: the README documents commands, it changes none.

## Goal
A visitor reading only the first screen of the README learns what failure esq fixes, what they get, how to install it and the one command to run, sees a real feature recorded from plan to merge, and never has to learn the 24 command names to ship a first feature.

## Done looks like
- The first screen states the pain in the reader's terms (an AI session that loses the plan, calls its work done without proof, leaves the reader to test it), what esq gives instead, the two install lines, and `/esq:advance` as the command to run — before any principle list.
- The first-use path names `/esq:advance` as the entry point and at most three other commands; everything else is reference further down.
- Near the top, a real record of one esq feature from its plan commit to its local merge, every commit hash resolving in this repository, with a link to the plan file whose execution log shows what each phase proved; nothing in it names another project.
- Every command is still in the `## Commands` table, its rows unchanged, and every per-command paragraph is still in the README, whole, lower down as reference; `./scripts/audit.sh` passes.

## Approaches considered
- **Reorder and rewrite the top, move the rest whole (chosen).** New top: pain → fix → install → `/esq:advance` → proof; then the principles; then `## Commands` and, below it, the old new-project, first-feature and per-command sections moved verbatim as reference. User benefit: the decision happens on the first screen; nothing documented is lost (CLAUDE.md § README is public). Cost: one file, three commits. Limitation: some first-use sentences restate, briefly, what the reference section says in full.
- **Split the reference into `docs/COMMANDS.md`.** Shorter README, but `check-structure.sh` § 3 reads the table from `README.md`, so the check or its default would change, and the README would no longer be the single public documentation CLAUDE.md names. Loses on both counts.
- **Proof as an animated recording (GIF, asciinema, VHS).** The backlog row's preferred medium. No capture tool is installed here (`asciinema`, `agg`, `vhs`, `svg-term` all absent, checked 2026-12-06), a faithful capture needs a live interactive Claude Code session, and an asciinema cast does not play inside a GitHub README. A text record of real commits renders everywhere, on a phone too, and every hash in it can be checked. The animation is filed as B-223 with this detail, so the mandate is kept.

Codex counter-plan: not run (usage limit), see the commit body.

## Recommendation
Approach 1. The proof is the real history of `cut-build-fixed-context-load`, a unit of this repository taken from plan to merge by esq: plan commit `82ce63a`, four task commits (`d7f6818`, `ca58374`, `8b15428`, `a5c326c`), the phase log `29ca304`, the review mark `18b7374`, the backlog close `6ffa1fe`, the local merge `53faa55` into `main`, linked to `docs/plans/2026-12-05-cut-build-fixed-context-load.md`, whose execution log shows what the phase verified and what it decided for the user. It was chosen because it went the whole way in one phase and its plan names no other project (the trace grep returns 0 for it; several older plans do not). The record is shown as commit subjects, short hashes and one line per step, not as slash commands, so the first-use path's command count stays honest.

The first-use path: `/esq:advance docs/brief.md` for a new project from a brief; for an existing codebase, `/esq:work <what you want>` records the item, does it when it is small, and otherwise hands it to `/esq:advance B-NNN`, which plans, builds, reviews and merges locally, asking only what is the user's. `/esq:status` may be named for orientation. That is `/esq:advance` plus at most three others. `/esq:advance` takes no free text (`plugin/skills/advance/SKILL.md` step 2: a `Now` slug, a `B-NNN` or a brief), so `/esq:work` is the honest first step on an existing codebase.

## Phases

Single phase: one file, three atomic commits.

### Phase 1 — The README's front door
- **Goal:** the first screen sells and starts the reader on `/esq:advance`, a real recorded feature sits near the top, and the full command reference sits lower, whole.
- **Files touched:** `README.md`
- **Tasks:**
  - Task 1.1: docs(readme): move the command reference below a one-entry-point first-use path (B-217). Replace `## Starting a new project` and `## Your first feature` at the top with a short first-use section naming `/esq:advance` and at most three others (`/esq:work`, `/esq:status`, optionally `/esq:grill`); move the old `## Starting a new project` section, the old `## Your first feature` section and the per-command paragraphs (old lines 64–240) verbatim below `## Commands` as reference (headings may be demoted or renamed, body lines unchanged). Leave the `## Commands` table rows byte-identical and `## Expertise` intact; keep `/esq:<name>` references only to commands that exist.
  - Task 1.2: docs(readme): open on the pain, the fix, install and one command (B-216). Rewrite the top: the title, the failure esq fixes in the reader's terms, what they get, `## Install` (the two `/plugin` lines by line 30), then the one command. Move `## What it optimizes for` below install, unchanged in substance.
  - Task 1.3: docs(readme): show one feature recorded from plan to merge (B-215). Between the one command and the principles, a short section with a fenced block between `<!-- proof:start -->` and `<!-- proof:end -->`: the real commits of `cut-build-fixed-context-load` from plan to merge (hashes and subjects as in `git log 82ce63a^..53faa55`), at most 72 characters per line, plus a link to its plan file and one sentence on what its execution log shows. No hash, name or path from outside this repository.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — PASS; the structure check finds every command in `## Commands`, every module in `## Expertise`, and every `/esq:` reference resolving
  - `(auto)` `diff <(git show 6f7628e:README.md | awk '/^## Commands/{f=1;next} f&&/^## /{exit} f&&/^\|/') <(awk '/^## Commands/{f=1;next} f&&/^## /{exit} f&&/^\|/' README.md)` — no output, exit 0: the Commands table rows are byte-identical to before
  - `(auto)` `git show 6f7628e:README.md | sed -n '64,240p' | grep -vE '^(#|$)' | grep -vxFf README.md` — no output (exit 1): every non-heading line of the old new-project, first-feature and per-command sections survives verbatim
  - `(auto)` `awk '/^## Commands/{exit} {print}' README.md | grep -oE '/esq:[a-z]+' | sort -u` — prints `/esq:advance` and at most three other names
  - `(auto)` `awk '/plugin install esq@esquisse/ && !n{n=NR} /^## What it optimizes for/{w=NR} /<!-- proof:start -->/{p=NR} END{exit !(n && n<=30 && p && p<=60 && w>n)}' README.md` — exit 0: install by line 30, the proof by line 60, the principles after install
  - `(auto)` `awk '/<!-- proof:start -->/,/<!-- proof:end -->/' README.md | grep -oE '[0-9a-f]{7,40}' | sort -u | xargs -n1 git cat-file -e` — exit 0: the proof shows at least one hash and every hash resolves in this repository
  - `(auto)` `awk '/<!-- proof:start -->/,/<!-- proof:end -->/' README.md | LC_ALL=C.UTF-8 grep -nE '^.{73,}'` — no output (exit 1): no proof line wider than 72 characters
  - `(auto)` `grep -ciE 'events-tracker|assets-prospection|propulse|paysagiste|tamival|tamialog|prosperia|synergie' README.md docs/plans/2026-12-05-cut-build-fixed-context-load.md` — prints `:0` for both files (exit 1): neither the README nor the linked plan names another project

## Rollout
- (user) Push `main`, then open the repository page on GitHub on your phone: the first screen shows the problem, the install lines and `/esq:advance`, the recorded feature follows; the Commands table further down is unchanged.

## Risks
- Pre-mortem: a visitor still does not install because the first screen reads as a feature list, not their pain. Task 1.2 owns this: the opening names the failure as the reader meets it, before any esq vocabulary; review judges the copy against `## Done looks like`.
- A text record is less vivid than the animation the reference READMEs open with. Filed as B-223 (animated capture of a real session at the top) rather than built here, because it needs a capture tool and a live session.
- An existing codebase needs two commands (`/esq:work` then `/esq:advance B-NNN`) because `/esq:advance` takes no free text. A change to `/esq:advance`'s arguments is a product change outside this unit; the README states the two steps honestly.
- The table-identity and verbatim checks diff against `6f7628e`: if another unit edits a Commands row or a moved paragraph on `main` before this lands, those two steps go red on the merged tree and must be re-pointed at the new base, not weakened.
- Several older tracked plans name other projects (trace grep, 2026-12-06); the proof links only to a clean one. The older ones are outside this unit.
- No expertise module covers public-facing README or onboarding copy; filed as B-224 (expertise candidate).

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-06

**Plan committed at:** 9a774ce

**Commits:** 89f4766, 5d24ac2, 1d66cbc

**Verified:** 1d66cbc3ec95e6bd3df79fb05344c53a4de79ac8
- `./scripts/audit.sh`
- `diff <(git show 6f7628e:README.md | awk '/^## Commands/{f=1;next} f&&/^## /{exit} f&&/^\|/') <(awk '/^## Commands/{f=1;next} f&&/^## /{exit} f&&/^\|/' README.md)`
- `git show 6f7628e:README.md | sed -n '64,240p' | grep -vE '^(#|$)' | grep -vxFf README.md`
- `awk '/^## Commands/{exit} {print}' README.md | grep -oE '/esq:[a-z]+' | sort -u`
- `awk '/plugin install esq@esquisse/ && !n{n=NR} /^## What it optimizes for/{w=NR} /<!-- proof:start -->/{p=NR} END{exit !(n && n<=30 && p && p<=60 && w>n)}' README.md`
- `awk '/<!-- proof:start -->/,/<!-- proof:end -->/' README.md | grep -oE '[0-9a-f]{7,40}' | sort -u | xargs -n1 git cat-file -e`
- `awk '/<!-- proof:start -->/,/<!-- proof:end -->/' README.md | LC_ALL=C.UTF-8 grep -nE '^.{73,}'`
- `grep -ciE 'events-tracker|assets-prospection|propulse|paysagiste|tamival|tamialog|prosperia|synergie' README.md docs/plans/2026-12-05-cut-build-fixed-context-load.md`

**What got built:** README.md now opens on the pain, the fix, the two install lines (line 24) and `/esq:advance` as the one command, then a recorded plan-to-merge run of cut-build-fixed-context-load (proof block at line 54), then the principles; the new-project, first-feature and per-command sections sit whole under `## Command reference` below the unchanged Commands table.

**Verification:**
- (auto) ./scripts/audit.sh — exit 0, Clean — 7 checks (product), structure: 24 commands, 23 expertise modules, README coverage; 30 s
- (auto) Commands table rows vs 6f7628e — diff empty, exit 0
- (auto) old lines 64–240 non-heading lines all present verbatim — no output, exit 1
- (auto) /esq: names before ## Commands — /esq:advance, /esq:status, /esq:work (advance + 2)
- (auto) install at line 24 ≤ 30, proof:start at line 54 ≤ 60, principles after install — exit 0
- (auto) proof hashes (9) all resolve via git cat-file -e — exit 0
- (auto) no proof line wider than 72 characters — no output, exit 1
- (auto) other-project trace grep — README.md:0, cut-build plan:0, exit 1

**Decided for you:**
- product: the opening names the pain as an AI session that loses the plan, calls the work done without proof and leaves you to click through the app — the reader's failure before any esq vocabulary — undo: rewrite lines 3–5 of README.md
- design: the proof block lists each step's role (plan, build, verify, review, close, land) beside its hash, with subjects wrapped under the hash column to stay within 72 characters — undo: edit the fenced block between the proof markers in README.md
- design: the moved reference sits under a new `## Command reference` heading with `### Starting a new project`, `### Your first feature` and an added `### More commands` before the per-command paragraphs — undo: rename or remove those headings in README.md

**Surprises / decisions made during execution:** - The first-use path names `/esq:advance` plus two others (`/esq:work`, `/esq:status`); `/esq:grill` stayed in the reference, since the plan made it optional.
- Commit subjects longer than 72 characters with their hash are wrapped onto a continuation line rather than shortened, so every subject stays as `git log` prints it.

**Backlog candidates:** None.

**For Phase 2:** Last phase. Review should judge the opening copy against `## Done looks like`; the table-identity and verbatim checks diff against 6f7628e and must be re-pointed, not weakened, if main edits a Commands row or a moved paragraph before landing.
