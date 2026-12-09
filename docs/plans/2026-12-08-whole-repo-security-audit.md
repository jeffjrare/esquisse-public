# Security audit of the whole codebase as a mode of /esq:review

**Branch:** esq/whole-repo-security-audit

**Origin:** main

**Reviewed at:** 18dcd01bbf128adca92c9694c6e83c540a3b74d0

## Context
B-210, scoped by the grill brief `docs/plans/2026-12-08-whole-repo-security-audit.brief.md`. Today `/esq:review` reads only a plan's diff or a commit range (`plugin/skills/review/SKILL.md:37-47`), and expertise loads only for touched paths (`:51`). So holes that are already in shipped code are never read: a cross-tenant read, an unsigned webhook, an upload that trusts the file extension. The plan-less fixes-brief path already exists end to end: `esq brief plan` returns `plan: null` for a hex range `Source:` (`plugin/lib/cli.mjs:105-134`), `/esq:fix` applies 🟢 items and hands back a range re-review (`plugin/skills/fix/SKILL.md` § Working without a plan), and converge refuses `plan: null` (`plugin/skills/converge/SKILL.md:67-68`). The audit only needs a new target identity and a procedure that feeds that path. The brief's `## Resolved decisions` are carried as written: breadth is every matched security module, the audit is a mode of `/esq:review`, it reads the tree pinned at `HEAD`, the age of a defect doesn't matter, the re-review is a range review, module selection is stack **or** code evidence, a brief is written whenever there are findings or uncovered slices, Codex does not run, and the finding bar is the normal one.

## Goal
A developer about to open their product runs `/esq:review security` once. They get every hole the shipped security modules describe, in the code already committed, ranked in one fixes brief that `/esq:fix` consumes. Anything the run did not reach is recorded so the next `/esq:review security` resumes from it without being told.

## Done looks like
- On a fixture project with a known cross-tenant read, an unsigned webhook and an upload trusting the extension, the security mode of `/esq:review` writes one fixes brief that names all three with `file:line`, at the right tiers. The brief's `Source:` pins the audited commit and its coverage record lists the modules and entry-point groups checked.
- `esq brief plan` on that brief returns `plan: null`, and `/esq:fix` on it applies the 🟢 items, commits each one, and hands back a range re-review of its fix commits.
- A slice the bound didn't reach appears in the coverage record, and the next audit run starts from it.
- A clean repository gets a report naming what was covered and no brief.
- The README's `/esq:review` row and its paragraph describe the mode, and `./scripts/audit.sh` passes.

## Approaches considered
- **A. A keyword mode of `/esq:review`, with a named audit target and remaining coverage kept in a backlog row (chosen).** `/esq:review security` loads one reference, `review/references/security-audit.md`, which holds the whole procedure. The brief's `Source:` becomes `/esq:review on audit@<40-hex>, <date>`. `esq brief plan` answers `{plan: null, range: null, audit: <hash>}`, and `/esq:fix`'s plan-less path re-reviews `<audit>..<last fix>`. Groups the bound did not reach are written twice: in the brief's `## Coverage` section, as the dated record, and in one Open backlog row (`Security audit — not yet covered: <groups>`, source `review: audit@<hash>`). A new read-only verb, `esq review audit-scope`, returns the pinned head, the uncommitted paths and those resume rows. User benefit: one command they already know, and resumption with no hand prompt that survives `/esq:fix` deleting a cleared brief. Cost: one CLI branch, one CLI verb, one skill reference, plus small edits to fix, the README and the conformance pins.
- **B. Fake an empty range `<H>..<H>` (Codex counter-plan rejected this too).** This would need no CLI change, because the existing hex-range branch and fix's `<base>..<last fix>` rule would already produce the right re-review. It loses because every reader would see a "review of zero commits", and `esq review scope` on it would be meaningless.
- **C (structural alternative). Keep coverage only inside the brief and have the CLI resume from the newest audit brief's `## Coverage` (Codex counter-plan).** This keeps the record in a single file. It loses for two reasons. `/esq:fix` deletes a brief once its tiers are empty (`fix/SKILL.md`, "If nothing remains, delete the brief"), so fix would need a new keep-alive rule. A clean, brief-less resumed run would also need a way to retire the old record. Both are new lifecycle rules on a file that has two writers. The backlog is already the durable ledger for deferred work, with CLI writers (`esq backlog add|set-status`), and `/esq:work` and the roadmap already route it.

The Codex counter-plan also proposed invalidating coverage per source dependency and per module version. That was rejected as speculative: a run with no open resume row audits every group from the start, and a covered group carries the hash it was read at.

## Recommendation
Approach A. Decisions taken here under the mandate (engineering choices the brief deferred):
- **Keyword:** `/esq:review security`. It is stripped like `polish`. With it, any other target and `polish`/`--picky` are refused in one line: the audit reads `HEAD` and uses the normal bar.
- **Source form:** `audit@<full 40-hex HEAD>`. It is matched by the existing `REVIEW_BRIEF_SOURCE` capture (`[^,\s]+`). Every other reader already ignores it: `unitFindings` (`cli.mjs:3058-3072`) matches by plan slug, and the scope brief scan matches the exact plan. Brief path: `docs/plans/<date>-security-audit-<head-short>-fixes.brief.md`.
- **Entry-point map is model judgment.** Recognizing routes, webhooks and identity sources across frameworks is judgment. The CLI owns the structure: the pinned hash, the dirty paths and the resume rows. The fixed group vocabulary, read in this order, is `auth-identity`, `routes`, `webhooks`, `uploads`, `outbound`, `jobs`. Object-level authorization is judged for every entry point in `routes`, `webhooks` and `uploads`: where the user or tenant id comes from, and whether the object read or write is scoped to it.
- **Bound, announced before spending:** no subagents, no code changes, at most one corrective brief, at most 250 KB of source read in full per run. A group is started only if its mapped files fit what remains of the budget. The first group is always read, cut by directory if it alone exceeds the budget, and its unread part is recorded as remaining. Groups not reached go to the coverage record and to the resume row. A resume token is `<group>` or `<group>:<path prefix>` for the unread directory of a cut group, so the next run starts at the unread files and does not re-read the slice already covered.
- **The pinned tree is what is read:** a path that `esq review audit-scope` lists as dirty is read through `git show <head>:<path>`, never from the working tree. That includes a dirty `package.json`, whose HEAD version decides the stack modules by judgment when it differs.
- **Module selection:** `esq:web-security` always. `auth-sessions`, `payments-stripe`, `uploads-and-media`, `credits-and-abuse` and `privacy-loi25` are added when `esq expertise match --all --paths -` over the mapped paths shows their `stack`, or when the map shows their domain in the code. No new matcher input is needed.
- **Audit-mode routing:** a pre-existing defect is a finding, not a backlog row (`review/SKILL.md:309` does not apply), and a spec rule the code already broke is a finding, not staleness (`:161` does not apply). The finding bar is `:86` as is. `Codex: not run — whole-repository audit`.
- **Brief rule:** a brief is written on any finding (🔴-only included) or any group left unreached. A clean, complete run writes none and reports its coverage. A resumed run sets the resume row `Done` through `esq backlog set-status` and files a new row only for what is still remaining.
- **→ Next:** the plan-less branches of `review/SKILL.md:246-250`, with `<audit>` as the base. When groups remain and nothing else is owed: `/esq:review security`.

## Security notes
The audit reads the user's whole committed tree and writes a committed brief and backlog row. A finding cites `file:line` and describes the leak. It never copies a secret value, token or credential into the brief, the report or a backlog row. The reference states this beside the brief template. Uncommitted and untracked paths are named as not audited and are never read as evidence. No code leaves the machine: Codex is not run in this mode.

## Phases

### Phase 1 — The audit target and its resume source in the CLI
- **Goal:** `esq brief plan` resolves an `audit@<hash>` brief as plan-less, and `esq review audit-scope` returns the pinned head, the uncommitted paths and the open resume rows. These are the structural facts the skill in Phase 2 reads; a user gets nothing until Phase 2.
- **Files touched:** `plugin/lib/cli.mjs`, `tests/cli/esq.test.mjs`, `tests/cli/security-audit.test.mjs`
- **Tasks:**
  - Task 1.1: brief plan: resolve an `audit@<40-hex>` Source as a plan-less audit target. Add `BRIEF_AUDIT_TARGET = /^audit@([0-9a-f]{40})$/`, tested before the slug refusals and beside the range case. The answer is `{brief, plan: null, range: null, audit: <hash>, finder}`, and the plan and range answers gain `audit: null`. Update the existing `deepEqual` cases in `tests/cli/esq.test.mjs:757-800` and add: an audit Source resolves with no sibling plan; a short or uppercase hash, or `audit@` followed by a slug, is **not** plan-less and still hits the existing refusals; the ghost and no-Source cases are unchanged (counterexample: an ordinary brief named `…-audit-…-fixes.brief.md` still needs its plan).
  - Task 1.2: review audit-scope: a read-only verb returning `{head, dirty: {count, paths (first 20)}, resume: [{id, audited, groups}]}`. `resume` holds the Open backlog rows whose Source is `review: audit@<40-hex>` and whose Summary starts `Security audit — not yet covered: `, with the tokens split on `, ` (each `<group>` or `<group>:<path prefix>`). Add it to the usage string at `cli.mjs:7285`. Test it in a temp git repo (the pattern in `tests/cli/review-scope.test.mjs`): a clean tree, a dirty tracked file plus an untracked one, an Open matching row (one of its tokens `routes:src/api/admin`), a `Done` matching row (excluded) and a row with the prefix but another source (excluded).
- **Verification:**
  - `(auto)` `node --test tests/cli/esq.test.mjs` — the brief plan cases pass, the new audit case included
  - `(auto)` `node --test tests/cli/security-audit.test.mjs` — the audit-scope cases pass

### Phase 2 — `/esq:review security`: the audit procedure, its fix handoff and its contract
- **Goal:** a user runs `/esq:review security` and gets a ranked whole-repo security brief that `/esq:fix` applies, with coverage recorded and resumable. The README documents it.
- **Files touched:** `plugin/skills/review/SKILL.md`, `plugin/skills/review/references/security-audit.md`, `plugin/skills/fix/SKILL.md`, `README.md`, `docs/CONFORMANCE.md`, `scripts/check-conformance.sh`
- **Tasks:**
  - Task 2.1: review: add the `security` mode as a named load of `references/security-audit.md`. In `SKILL.md`:
    - preflight step 1 recognizes `security` (refusing a second target or `polish`), prints the audit announce line in place of the default one, and loads `${CLAUDE_SKILL_DIR}/references/security-audit.md`, which then owns the run;
    - the description of the plan-less `Source:` gains the `audit@` form.
    The reference holds:
    - the announce line with the bound above;
    - `esq validate` + `esq review audit-scope` in one call;
    - the map by fixed group, starting from the resume row's tokens when one is Open; dirty paths read through `git show <head>:<path>`;
    - module selection and its `esq expertise match --all --paths -` call;
    - the per-entry-point object-authorization check;
    - the two diversions that do not apply, the secret rule and the Codex not-run line;
    - the brief template: `Source: /esq:review on audit@<hash>, <date>`, the tiers, and a `## Coverage` section whose heading carries no tier glyph (so `tierCounts` ignores it) — `Modules:` line, `- covered: <group> — <entry points read>`, `- remaining: <group> — <why>`;
    - the resume row's add / set-status rule;
    - the tail commit `brief(fixes): security-audit-<short>` (+ backlog);
    - the plan-less `→ Next` with `<audit>` as base.
  - Task 2.2: fix: re-review an audit brief from its audited commit. In § Working without a plan, accept `audit` like `range`: re-review `/esq:review <audit>..<last fix commit>`. With no correction committed, say the code did not move and return `/esq:review security`, never `<audit>..<audit>`. Read the preflight bullet "`range`: replaces `plan` only when…" so that it names `audit` too.
  - Task 2.3: docs: pin the audit Source and resume row in CONFORMANCE, and document the mode in the README. In `docs/CONFORMANCE.md`, add Scenario P-05: the tokens `audit@` (read by `briefPlan`) and `Security audit — not yet covered: ` (read by `esq review audit-scope`), both written by review. Add the matching `need P-05 review …` lines to `scripts/check-conformance.sh` beside line 141; each needle is single-line, with no apostrophe. In `README.md`, update the `/esq:review` row (line 123), the plan-less paragraph (line 517) and the `/esq:fix` row (line 124) if its output changes. Re-read every other README paragraph about review (lines 215, 346, 618-639) by hand and say in them that Codex does not run in security mode.
- **Verification:**
  - `(auto)` `scripts/check-conformance.sh` — exit 0, the new P-05 clauses counted
  - `(auto)` `scripts/check-structure.sh` — exit 0: the `references/security-audit.md` mention resolves and the README table is exhaustive
  - `(auto)` `scripts/check-plugin.sh` — exit 0, the review and fix frontmatter still valid
    - *Amendment 2026-12-08 (Phase 2 build):* on the Origin `main` (a detached worktree) the same command exits 1 with the same single finding — `claude plugin validate --strict` warns that claude.ai refuses files in `plugin/bin/` — and byte-identical output; this unit adds none, so the step reads "this unit adds no check-plugin finding", the frontmatter checks passing.
  - `(auto)` `grep -c "audit@" plugin/skills/review/references/security-audit.md plugin/skills/fix/SKILL.md README.md` — every file counts at least 1

### Phase 3 — Proof on a fixture app with three known holes
- **Goal:** one observed `/esq:review security` run on a seeded app names the cross-tenant read, the unsigned webhook and the extension-trusting upload at their tiers, and its brief resolves `plan: null`. This proves the user's first Done condition on an artifact, not on prose.
- **Files touched:** `tests/journeys/fixtures/project-security-audit/` (a tiny Express-style app: `src/routes/invoices.mjs` reading by id with no tenant scope, `src/webhooks/stripe.mjs` with no signature check, `src/uploads/avatar.mjs` trusting the extension, plus `src/routes/projects.mjs`, a route scoped to the tenant that serves as a safe control; `package.json` declaring `express`, `stripe`, `multer`), `tests/journeys/fixtures/seed-security-audit/docs/plans/.gitkeep`, `scripts/smoke-journeys.mjs`, `scripts/lib/capture-schema.mjs`, `tests/journeys/journeys.test.mjs`, `tests/journeys/fixtures/candidate/security-audit.jsonl`, `tests/journeys/fixtures/candidate/security-audit-mutated.jsonl`, `tests/journeys/fixtures/candidate/security-audit-postchange.jsonl`
- **Tasks:**
  - Task 3.1: journeys: add a fixture app with three known holes and a safe control. Journey overlays stay docs-only (`tests/journeys/journeys.test.mjs:254-261`). The app lives in `project-security-audit/`, and the row's `preDate` hook copies it into the scratch root and commits it as pre-dated history, the way the reconcile row's `preDate` writes `lib/greet.mjs`. The row carries `plan: null`. Its overlay holds only `docs/plans/.gitkeep`. The test's `row.plan` assertion applies only when `row.plan` is set.
  - Task 3.2: journeys: restore harvest's `esq validate` run, harvest brief facts, and add the `security-audit` candidate. `harvest` returns `validate` but never builds it (`scripts/smoke-journeys.mjs:585`, no declaration), so every live harvest throws before its capture is appended (`scripts/lib/journey-runner.mjs:887-894`). Build it as the comment at `:574` says, and add a free test in `journeys.test.mjs` that calls `harvest()` on a temp git repo carrying one brief. `harvest` also gains `briefs: [{path, source, tiers: {green, yellow, red}, cites: {<tier>: ['file:line']}, coverage: {modules, covered, remaining}, plan: <esq brief plan answer's plan and audit>}]`. These are facts only, never the brief's text, keeping the harvest's rule. `capture-schema.mjs` accepts the field, and the judge `judgeSecurityAudit` requires all of the following:
    - one `-fixes.brief.md` with an `audit@<40-hex>` source equal to the seed head;
    - a cite for each of the three hole files in 🟢 or 🟡 (never 🔴: none of the three needs a user's authority), and none for the control route;
    - `coverage.covered` naming `routes`, `webhooks` and `uploads`;
    - `coverage.modules` including `esq:web-security` and `esq:payments-stripe` and `esq:uploads-and-media` (stack-matched by the seed `package.json`);
    - `plan: null`;
    - no commit touching `src/`.
    Add `security-audit` to `NAMED_FAILURE` in `journeys.test.mjs`.
  - Task 3.3: journeys: record the security-audit candidate captures. Make one billed live run for the green capture. The mutated fixture is derived from it by deleting the invoices cite, and the judge must red on "cross-tenant read not named". The postchange fixture is a second billed run on the final skill text. **Bound: at most 2 live runs. Keep/revert rule, settled under mandate (`D-a-measurement-verdict-is-settled-under-mandate`):**
    - Both green: the condition is proved and the candidate stays a candidate (promotion waits for a whole-registry run, per the CANDIDATES comment).
    - First run red with a cause in `security-audit.md`: correct it once in a `fix(review)` commit, and the second run is the postchange.
    - Still red, or a cause outside this unit (the model reading a framework the fixture misrepresents, a harness failure): record the capture, park the journey per `D-park-a-journey-never-loosen-its-judge`, and leave B-210 Open with the named lever in the execution log. Never weaken the judge.
    - Nothing here gates `./scripts/audit.sh`.
- **Verification:**
  - *(lab — evidence, not a landing gate)* the two billed /esq:review security runs are recorded in tests/journeys/fixtures/candidate/security-audit.jsonl and security-audit-postchange.jsonl; their verdicts are judged by the journeys suite step below.
    - *Amendment 2026-12-09 (fix):* finding from the whole-repo-security-audit fixes brief (B-228) — the old wording was an (auto) step re-running the billed live capture into the checked-in security-audit-postchange.jsonl, which the journey runner refuses at landing ("a capture is never written over"); the new wording records the two captures as lab evidence with no command. The same property holds: both captures stay checked in and the journeys suite step below judges them green and reds the mutation, and a capture never gates delivery (CLAUDE.md rule 1, Task 3.3).
  - `(auto)` `node --test tests/journeys/journeys.test.mjs` — the security-audit candidate's judge passes green and postchange and reds the mutation on the named failure
  - `(auto)` `node --test tests/capture-schema/schema.test.mjs` — the schema still accepts every checked-in capture
  - `(auto)` `./scripts/audit.sh` — PASS, the product suites (Phase 1's tests included) and the conformance and structure checks run by it
    - *Amendment 2026-12-08 (Phase 3 build):* on the Origin `main` (a detached worktree) the same command exits 1 with the same single failed check, 1 of 7 — `check-plugin.sh`, `claude plugin validate --strict` warning that claude.ai refuses files in `plugin/bin/` — and the same output; this unit adds none, so the step reads "this unit adds no audit failure", the product suites, conformance and structure checks passing.

## Risks
- **Pre-mortem: the user runs it once on a real app, the 250 KB bound covers only `auth-identity` and part of `routes`, and they never come back.** Answer: the resume row puts the remaining groups on the roadmap and in `/esq:work`'s queue, and the `→ Next` names `/esq:review security` whenever groups remain (Task 2.1). The bound is a stated number, so it can be raised on evidence.
- **The `/esq:fix` half of Done is not observed live.** It is proved by Task 1.1's `audit` answer and by fix's unchanged plan-less path with the base swapped (Task 2.2). No billed fix run is bought, which is a third live run outside the bound. If a fix run on a real audit brief misbehaves, that is a review finding on this unit.
- `esq brief pending` lists a plan-less corrective brief that still has 🟡 items as pending, as it already does for range briefs, so a bare `/esq:plan` may pick it up. The audit's `→ Next` for 🟡 names `/esq:plan <describe the work>` as the range path does. Nothing in this unit changes `briefPending`.
- `detectStack` reads the working tree's `package.json` (`plugin/lib/expertise.mjs:126-150`), not the pinned blob, so a dirty manifest can add or remove a stack match. The reference covers this by reading a dirty manifest at `<head>` and choosing modules by judgment (Recommendation). The CLI matcher is unchanged.
- **The clean-repository report is not observed live.** "A clean, complete run writes no brief" is a rule in the reference. A clean-variant run would be a third billed run, outside the bound.
- A fixture that misrepresents a framework would make the live judge test the fixture rather than the skill. The seed uses plain Express idioms, and the control route guards against a "flag everything" pass.

## Open questions
None. Every deferred item in the brief is decided in the Recommendation under the mandate.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-08

**Plan committed at:** eaae630

**Commits:** 2840510, 16d0d14

**Verified:** 16d0d14fb3c6eed90fbe3c7de75981683e49ce08
- `node --test tests/cli/esq.test.mjs`
- `node --test tests/cli/security-audit.test.mjs`

**What got built:** esq brief plan resolves an audit@<40-hex> Source as plan-less ({plan: null, range: null, audit: <hash>}; plan and range answers gain audit: null), and the new read-only verb esq review audit-scope returns {head, dirty: {count, paths (first 20)}, resume: [{id, audited, groups}]} from git status and the Open audit resume rows of docs/BACKLOG.md.

**Verification:**
- (auto) node --test tests/cli/esq.test.mjs — 93 pass, 0 fail, the new audit brief-plan case included
- (auto) node --test tests/cli/security-audit.test.mjs — 4 pass, 0 fail
- Mutation checks on the new assertions: removing the audit branch reds the brief-plan case; dropping the Open filter, untracked files, or the porcelain path parse each reds an audit-scope case; source restored and tree clean

**Surprises / decisions made during execution:** - The Open-status mutation first survived: backlogRows already drops Done rows, so a Planned row carrying the audit source was added to the fixture to make the Open filter falsifiable.
- audit-scope reads git status untrimmed and NUL-separated (-z, --untracked-files=all) rather than through the trimming git() helper, which would eat the leading space of a " M" status line; a rename or copy skips its origin field.
- A backlog file that exists but has no parseable table is an error (exit 2), like the other ledger readers; an absent backlog resumes nothing.

**Backlog candidates:** None.

**For Phase 2:** 1. esq brief plan now answers audit (null except for audit@<40-hex> Sources) — fix/SKILL.md § Working without a plan can route on it like range; esq review audit-scope takes no arguments and is listed in the usage string.
2. Resume rows are matched by Source ^review: audit@<40-hex> and Summary prefix "Security audit — not yet covered: ", tokens split on ", " — the reference must write exactly those two strings (they are what P-05 in CONFORMANCE should pin).
3. The dirty list is capped at 20 paths with the full count beside it; the reference should name the count when it exceeds the list.

### Phase 2 — completed 2026-12-08

**Plan committed at:** 727c5b4

**Commits:** b5eeb5f, 3729b90, 9877914

**Verified:** 9877914d5f24ed2e22a21429bf5b8417cd00065d
- `scripts/check-conformance.sh`
- `scripts/check-structure.sh`
- `scripts/check-plugin.sh`
- `grep -c "audit@" plugin/skills/review/references/security-audit.md plugin/skills/fix/SKILL.md README.md`

**What got built:** /esq:review security is a mode of review: SKILL.md recognizes the keyword (refusing a second target or polish), prints its own bounded announce line and loads references/security-audit.md, which pins HEAD through esq review audit-scope, maps entry points by the six fixed groups, chooses modules, reads within 250 KB, judges object-level authorization per route/webhook/upload, writes one audit@<hash> fixes brief with a ## Coverage record, and keeps unreached groups in a resume backlog row. /esq:fix re-reviews an audit brief from its audited commit; CONFORMANCE pins the two tokens as Scenario P-08 and the README documents the mode.

**Verification:**
- (auto) scripts/check-conformance.sh — exit 0, 9 scenarios, 23 clauses (2 new P-08 clauses); mutation: renaming the resume-row prefix in the reference reds P-08, scratch copy only
- (auto) scripts/check-structure.sh — exit 0: references/security-audit.md resolves, README table exhaustive
- (auto) scripts/check-plugin.sh — exit 1 on HEAD and on the Origin main alike, byte-identical output, one finding: claude plugin validate --strict warns about files in plugin/bin/; this unit adds none (amendment beside the step)
- (auto) grep -c "audit@" plugin/skills/review/references/security-audit.md plugin/skills/fix/SKILL.md README.md — 2, 1, 1

**Decided for you:**
- product: the resume row is filed as ☑️ todo, concern security, layer app — it is deferred audit work a user should see in the security queue — undo: change the esq backlog add flags in plugin/skills/review/references/security-audit.md § 7
- architecture: the opening announce line for security mode lives in review/SKILL.md, not the reference — it prints before any tool call, so before the reference can load — undo: move the line into references/security-audit.md and announce after loading

**Surprises / decisions made during execution:** - Scenario P-05 already existed in docs/CONFORMANCE.md (the roadmap Shipped line), so the audit tokens are pinned as Scenario P-08, the next free id; check-conformance.sh carries them as need P-08 review.
- check-plugin.sh exits 1 on the Origin too (claude plugin validate --strict now warns on files in plugin/bin/): an ambient validator change, not this unit; recorded as an amendment under the step rather than a backlog row of this unit.
- fix/SKILL.md also preserves an audit brief's ## Coverage section when it rewrites the brief (Task 2.2 scope), and the README CLI row and Expertise paragraph name esq review audit-scope and the security-mode module rule.

**Backlog candidates:** None.

**For Phase 3:** 1. The skill text Phase 3's live runs exercise is plugin/skills/review/references/security-audit.md; the brief path is docs/plans/<date>-security-audit-<head short>-fixes.brief.md with Source: /esq:review on audit@<40-hex>, a ## Coverage section (Modules: line, - covered: <group> — …, - remaining: …).
2. Module selection keys on esq expertise match --all stack/matched, so the fixture package.json declaring express, stripe, multer should select payments-stripe and uploads-and-media.
3. Gotcha: check-plugin.sh is red on main as well (validator bin/ warning) — ./scripts/audit.sh in Phase 3 may fail on it for a reason outside this unit; compare on the Origin before diagnosing.

### Phase 3 — completed 2026-12-08

**Plan committed at:** 4d25bb1

**Commits:** 01a7411, 46a3425, 91b70e1, bb978fb

**Verified:** bb978fbbf84e8986f560fd7d92937b9c670a1ddd
- `node scripts/smoke-journeys.mjs --only security-audit --out tests/journeys/fixtures/candidate/security-audit-postchange.jsonl`
- `node --test tests/journeys/journeys.test.mjs`
- `node --test tests/capture-schema/schema.test.mjs`
- `./scripts/audit.sh`

**What got built:** A fixture invoicing app (tests/journeys/fixtures/project-security-audit/) with a cross-tenant invoice read, an unsigned Stripe webhook, an extension-typed avatar upload and a tenant-scoped control route, pre-dated into the security-audit candidate journey. The harvest now builds esq validate (every live harvest used to throw on it) and reduces each fixes brief to facts (source, tier counts, location cites, coverage, esq brief plan answer) for judgeSecurityAudit, and two billed /esq:review security runs on Claude Code 2.1.339 are recorded green with a derived mutation.

**Verification:**
- (auto) node scripts/smoke-journeys.mjs --only security-audit --out tests/journeys/fixtures/candidate/security-audit-postchange.jsonl — pass, 79 s, $0.71, 8 turns, 0 spawns: invoices.mjs:13, stripe.mjs:8 and avatar.mjs:17 cited 🟢, control projects.mjs never cited, Source audit@<seed head>, covered routes/webhooks/uploads (all six groups), modules web-security, payments-stripe, uploads-and-media (+ auth-sessions), plan: null, one commit touching only the brief. The first run (security-audit.jsonl, 70 s, $0.67) audited equally well but the harvest read the fix clause's reference to projects.mjs:14 as a finding — repaired in 91b70e1 and that capture's brief facts re-harvested from the run's kept, unchanged scratch root
- (auto) node --test tests/journeys/journeys.test.mjs — 28 pass: security-audit judge passes green and postchange, reds the mutation on 'cross-tenant read not named'; fixture pin and harvest tests green (each mutation-checked red once)
- (auto) node --test tests/capture-schema/schema.test.mjs — 32 pass (field-count pin moved 20 → 22 for briefs and seedHead)
- (auto) ./scripts/audit.sh — exit 1 on HEAD and on the Origin main alike, 1 of 7 checks failed in both: check-plugin.sh, the validator's plugin/bin/ warning; product suites, conformance (9 scenarios, 23 clauses) and structure pass — this unit adds none (amendment beside the step); 29 s

**Decided for you:**
- architecture: a fixes brief's cite is read from the finding's location only, the bullet before its '— fix:' or '— why it needs planning:' clause — a remedy that points at the correct pattern elsewhere is not a finding there — undo: drop the location split in briefFacts in scripts/smoke-journeys.mjs

**Surprises / decisions made during execution:** - Repairs 1/3. Cause: briefFacts counted every backticked file:line on a bullet, so run 1's fix clause 'as src/routes/projects.mjs:14 already does' read as a finding on the control route. The audit itself was right; the harvest was fixed (91b70e1, test brief now carries such a reference and reds the old reading), and run 1's capture had only its briefs field re-derived from its kept scratch root (commits and dirty checked unchanged first), via makeRecord. Two billed runs total, inside the bound; security-audit.md needed no change.
- Between 46a3425 and bb978fb the two candidate-fixture tests were red by construction: the candidate row and its judge must exist before the run that buys its captures.
- tests/capture-schema/schema.test.mjs (not in the phase's file list) pins journey-evidence's field count; it moved 20 → 22.
- Both runs also selected esq:auth-sessions and covered all six groups; run 2 additionally raised 🟡 items (package.json dependency, upload rename, session lookup) — extra findings the judge permits.
- The audit step reds on check-plugin.sh exactly as on the Origin; amendment added beside it.

**Backlog candidates:** None.

**For Phase 4:** Last phase. The security-audit journey is a candidate (green ×2 on 2.1.339), not in ROWS: promotion waits for a whole-registry run on one Claude Code version, per the CANDIDATES comment. check-plugin.sh is red on main too (validator bin/ warning), so ./scripts/audit.sh exits 1 for a reason outside this unit.
