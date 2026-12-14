# Expertise chosen by the subject of the work, from conception on

**Branch:** esq/expertise-chosen-by-subject

**Origin:** main

**Reviewed at:** 2a570734bbd2e43b17fea017b41948645fd17c47

## Context
Expertise modules are found today by the paths a change touches and the packages the project declares. For a feature in a domain the code does not hold yet (a phone app for a project with nothing mobile), that finds nothing: `/esq:grill`, `/esq:work` and its inline fixes consult no expertise; `esq expertise match --all` answers thirty ids without what each covers, so `/esq:plan` judges relevance from a name; and `src/import/ai-extract.ts` matches no module because `esq:llm-features` knows `*-ai.*` and not `ai-*` (all verified in code 2026-12-14). The user reopened the 2026-10-25 ruling (D-expertise-modules-announced-by-stack) on 2026-12-14: the subject of the work chooses first, paths and stack stay as the net. Modules stay files, never skills: the skill listing is capped and already truncated, a skill costs every session, and it would serve conception no better. Picks up B-251.

## Goal
Someone who asks esq for a feature in a domain new to their project gets questions, a plan, a build and a review informed by the matching expertise from the first command, without configuring or naming anything.

## Done looks like
- Asked for a phone app on a project with nothing mobile, in French or in English, the first command that designs the work reads the mobile modules before it asks or plans, and says in one line which modules it read and which it left aside.
- The modules chosen at conception are written once in the brief; the plan carries them to its phases, and build and review read them without choosing again.
- A small fix done on the spot through `/esq:work` in a file of a covered domain reads that domain's module first.
- No session pays anything it did not pay before: the catalog is read only by a command that designs work, and that command reads a module only by section.
- The README explains, for a user, how expertise is chosen (subject first, paths and stack as the net), when it is read, what it costs and why modules are files rather than skills.

## Approaches considered
1. **The catalog describes itself; conception chooses from it; the brief records the choice (chosen).** The CLI adds each module's existing frontmatter description to the catalog answer; grill, work, ui and a brief-less plan choose by meaning from it; the choice is one `**Expertise:**` line in the brief that plan turns into its per-phase items. Benefit: a domain absent from the code is reachable in any language; cost: about 3,000 tokens once per conception command plus the sections read. Limit: selection is judgment, so it is measured once (below) rather than assumed.
2. **Register the modules as skills again.** Rejected by the mandate: about 2,900 tokens in every session of every project, a capped listing that already truncates descriptions, no written trace of what fired, and grill would load them no more than today.
3. **Keyword matching of the request in the CLI.** Structurally different (the CLI, not the model, selects by subject) and it loses: a request's meaning in French or English is judgment, and a keyword list per module is a second `**Paths:**` to maintain that misses the same way. Rejected by the mandate.

The Codex counter-plan arrived at approach 1 with the same structural choice (the brief's selection is durable input; the model selects, the CLI bounds). Merged from it: an explicit empty selection (`**Expertise:** none`) so a plan never re-chooses for a brief that judged nothing applies, a byte allowance beside the module cap, and negative cases beside the widened pattern.

## Recommendation
Approach 1. Owning component: `plugin/expertise/` + `plugin/lib/expertise.mjs` for the catalog answer and the outline; the skills for the selection. Boundaries held: the CLI still answers ids, descriptions, outlines and matches and never says which module a unit *should* read; modules stay outside `plugin/skills/`; the SessionStart note keeps its bounds and reads nothing more.

- `esq expertise match --all --describe` adds `description` to each entry. The flag keeps `/esq:review` and the build preflight, which only resolve ids, at today's size. Measured today: 6.4 KB without, about 18 KB with, under the 24 KB a tool result holds inline.
- `esq expertise outline <esq:name>…` answers the section outline of the modules a conception command chose, so it reads by section as `/esq:build` does (`expertiseOutline` already exists; this is its second consumer).
- One shared block, `shared:expertise-by-subject`, carried identically by grill, work, ui and plan (evidence: one rule in four skills that must change together): the catalog call, choosing by what the request sets out to do in whatever language it is written, the bound (at most five modules and 32 KB of sections, id 0 always, the modules left aside named in one line), and the line the brief carries.
- `**Expertise:**` in the brief's `## Constraints & context`: `esq:<name>, …` or `none`. `/esq:plan` given a brief with the line never calls `--describe`; it assigns every named module to the phase it bears on (or says in `## Risks` why one bears on none) and keeps its existing `match --all --paths -` call as the net.

## Phases

### Phase 1 — The catalog says what each module covers
Technical prerequisite: nothing changes for the user until Phase 2 reads it.
- **Goal:** the CLI answers descriptions and outlines for chosen modules, the narrow pattern is widened, and the before-arm of the measurement is on record.
- **Files touched:** `plugin/lib/expertise.mjs`, `plugin/lib/cli.mjs`, `tests/cli/expertise.test.mjs`, `plugin/expertise/llm-features.md`, `plugin/scripts/session-expertise.mjs`, `tests/hooks/session-expertise.test.mjs`, `README.md`
- **Tasks:**
  - Task 1.1: lab — record the before-arm, before any other task, and commit nothing but its numbers. In a `mktemp` copy of the journeys' seed (`tests/smoke/fixtures/seed`, git-inited, never the repository itself), run once `claude -p --model opus --plugin-dir <repo>/plugin --output-format stream-json --permission-mode bypassPermissions` with `ESQ_CODEX=off ESQ_TELEMETRY=0`, killed at 900 s, on the prompt `/esq:plan permettre d'installer l'application sur téléphone depuis les stores`. Read off the saved stream and the scratch repo, and write in the execution log: every `esq expertise` call and whether it came before the plan file was written, the modules the written plan names in its `**Expertise:**` items, total tokens and elapsed. **Bound, stated here: three billed runs in the whole plan (this one and the two of Task 2.6), plus at most one re-run of an arm a harness failure left without a stream.** `/esq:grill` has no before-arm to buy: its skill file names no expertise call today, which the code settles for free.
  - Task 1.2: feat(cli) — `esq expertise match --all --describe` answers each module's `description`; without the flag the answer is byte-identical to today's. README's Expertise section names the flag in the same commit.
  - Task 1.3: feat(cli) — `esq expertise outline <esq:name>…` answers `{ id, ageDays, stale, sections }` per module and an unknown id under `unread`; never a body. README in the same commit.
  - Task 1.4: fix(expertise) — `esq:llm-features` matches `ai-*`, `*-ai-*`, `ai_*` and `*_ai.*` names. Acceptance, in `tests/cli/expertise.test.mjs`: `src/import/ai-extract.ts` matches it; `src/air-quality.ts`, `src/email.ts` and `src/main.ts` do not.
  - Task 1.5: feat(hooks) — the session note's fixed pointer names `esq expertise match --all --describe` as what lists every other domain with what it covers; bounds unchanged, the byte-pinned test updated in the same commit.
- **Verification:**
  - `(auto)` `node --test tests/cli/expertise.test.mjs` — the expertise suite passes, including the described catalog (every shipped module carries its description, the whole answer under 24 KB), the unflagged answer unchanged, the outline verb and the widened pattern with its negatives
  - `(auto)` `node --test tests/hooks/session-expertise.test.mjs` — the session note names the describing form within its stated bounds

### Phase 2 — Conception chooses by subject, and the choice travels
- **Goal:** grill, work, ui and a brief-less plan read the expertise their request calls for; the brief records it; plan, build and review inherit it; the README explains it.
- **Files touched:** `plugin/skills/grill/SKILL.md`, `plugin/skills/work/SKILL.md`, `plugin/skills/ui/SKILL.md`, `plugin/skills/plan/SKILL.md`, `README.md`, `docs/MAINTAINING.md`
- **Tasks:**
  - Task 2.1: feat(grill) — after investigation and before the first question, grill runs the shared block: `esq expertise match --all --describe --paths -` (the files it read, possibly none), chooses by subject, `esq expertise outline` for the chosen, then the sections that bear on the decisions it is about to ask. Its announce bound gains `at most 5 expertise modules, by section`; the brief template's `## Constraints & context` gains the `**Expertise:**` line (`none` when nothing applies); the report names the modules read and those left aside. README row and paragraphs in the same commit.
  - Task 2.2: feat(work) — at an inline verdict only, before the edit, work runs the same call on the file it will touch and reads, by section, at most two modules a path matched or whose description covers the change; a routed verdict buys nothing (the command it names chooses). Acceptance: the routing block names the module read. README in the same commit.
  - Task 2.3: feat(ui) — ui's existing craft-expertise call gains `--describe` so a `--greenfield` run with no files chooses by the brief's subject, and the brief it writes carries the `**Expertise:**` line. Its three standing UI modules are its whole domain: read as today, outside the cap and never written in the line. A grill brief it enriches in place keeps the line it already carries: ui may add an id its screens call for, never removes one, and never re-chooses over a recorded `none` except by adding. README in the same commit.
  - Task 2.4: feat(plan) — plan branches on the line, not on the brief: an input carrying `**Expertise:**` is inherited (no `--describe` call, each named module lands in the `**Expertise:**` item of the phase it bears on, `none` is honored); any other input — a task, an older brief, a corrective brief — runs the shared block on its resolved subject, and the per-phase items are where that choice is recorded. The path-and-stack call stays as the net in both branches. Acceptance: the build diffs the four copies of `shared:expertise-by-subject` once and logs that they are byte-identical (no audit check hashes shared blocks). README in the same commit.
  - Task 2.5: docs(readme) — rewrite `## Expertise` so a user reads, in order: how a module is chosen (the subject of the work first, then paths and stack as the net), when it is read (conception, each phase, review), what it costs (nothing per session; one catalog read per conception; sections, at most five modules) and why modules are files rather than skills. Any cost-table row `docs/MAINTAINING.md` holds for the four skills is updated with the measured figure.
  - Task 2.6: lab — two after-arms, same harness and settings as Task 1.1, nothing committed but their numbers: the same French `/esq:plan` prompt, and `/esq:grill let people install this app on their phone from the stores` (a headless grill stops at its questions, and its stream shows what it read before them). Write in the execution log, per arm, the `esq expertise` calls in order, the modules read by section, the line naming those read and left aside, tokens and elapsed; then apply the rule below and say which branch of it applied in one line.
- **Keep/revert rule (settled here, applied by the executing session):**
  - *Target:* in each after-arm, at least one section of `esq:capacitor-android`, `esq:capacitor-ios`, `esq:store-review` or `esq:mobile-security` is read before the plan file is written (plan arm) or before the first question (grill arm), and the plan arm's `**Expertise:**` items name one. Both met → B-251 is Done at landing. A before-arm that already met it is reported as "gap not reproduced on a brief-less plan"; the change is kept, because the grill arm and the brief line are not what that arm exercises.
  - *Missed on either arm:* the change is kept (the CLI half and the brief line stand on their tests); B-251 stays Open with the named next lever: move the catalog call into that command's first batch. No further paid run.
  - *Cost:* plan after-arm total tokens more than 30% above the before-arm's, with the target met → halve the section allowance in the shared block (32 KB to 16 KB) in Task 2.6's commit; the module cap stays at five. No re-run: the log says the halved allowance is unmeasured. A rise the change cannot cause (a different number of phases written, a harness retry) is named and changes nothing.
  - *Not observed by any run, and reported as such:* a brief's line inherited by plan, and work's inline read. They rest on the skill text until a real run shows them in a report line.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — the default pass is green: the product suites, the skill corpus and plugin format checks, and the README's command coverage

## Risks
- **Pre-mortem — the likeliest reason this goes unused:** a conception command skips the catalog call when it believes the request is small. Answered by placing the call in the wave grill and plan already send (Tasks 2.1, 2.4) and by the report line naming what was read, which makes a skipped read visible to the user on every run.
- **The measurement is three runs, not a standing journey.** The candidate-journey contract wants a green baseline and a mutation fixture; a before-arm expected to miss fits neither, so the arms are one-off and only their numbers are kept. One run per arm cannot tell a habit from a coincidence: the report line on every real run is the standing evidence.
- **`/esq:review` still reads a matched module's whole file**, as it did before this unit; moving it to sections is a separate saving, not part of choosing by subject.
- **The described catalog grows toward the 24 KB inline limit** (about 18 KB at thirty modules, 460 characters allowed per description). The Phase 1 test pins the limit; crossing it is a prompt to shorten descriptions, not to spill.
- **An inherited selection goes stale when the plan widens the scope.** The path-and-stack net still runs at plan, build and review; a module the plan adds is written in its phase item, as today.
- **A widened pattern over-matches.** Task 1.4 carries its negatives; `*import*` was deliberately not added to `esq:uploads-and-media` (a CSV import is not decoded media, and the subject choice covers it).
- `/esq:ideas` stays as it is: a slate is not a design, and the idea chosen from it goes through grill or plan. `/esq:advance` inherits everything through work, grill and plan.
- `docs/ARCHITECTURE.md` and `docs/SPEC.md` describe the old selection rule until their next refresh (`/esq:arch`, `/esq:spec`, user-triggered, after landing).

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-14

**Plan committed at:** 8188ec0

**Commits:** 8c192ed, ff70070, 7cae9b4, 67f21fc

**Verified:** 67f21fc4d9f107b0bfdf9e76d78b7510759c2f7c
- `node --test tests/cli/expertise.test.mjs`
- `node --test tests/hooks/session-expertise.test.mjs`

**What got built:** `esq expertise match --all --describe` answers each module's description (unflagged output byte-identical to before), `esq expertise outline <esq:name>…` answers the section outline of chosen modules, `esq:llm-features` matches `ai-*`/`*-ai-*`/`ai_*`/`*_ai.*` names, and the SessionStart pointer names the describing catalog. Task 1.1's before-arm is on record below; it committed nothing.

**Verification:**
- (auto) node --test tests/cli/expertise.test.mjs — 12 pass, 0 fail (described catalog under 24 KB with every shipped description, unflagged answer without descriptions, outline verb, widened pattern with its negatives)
- (auto) node --test tests/hooks/session-expertise.test.mjs — 7 pass, 0 fail (header names `--all --describe`, 299 of HEADER_MAX 300)
- Unflagged `match --all` and `match <path>` diffed against a detached HEAD worktree of 8188ec0: byte-identical once the checkout path is normalized
- Each new assertion red once on purpose (describe line removed, dedupe removed, pattern reverted, pointer reverted), restored, tree clean
- Whole-repo audit not run here: the phase touched only the expertise branch of cli.mjs (no test pins its usage string outside tests/cli/expertise.test.mjs), expertise.mjs, one module's Paths line and the hook header; Phase 2's ./scripts/audit.sh covers every product suite
- Task 1.1 before-arm (one billed run, `/esq:plan permettre d'installer l'application sur téléphone depuis les stores`, opus, ESQ_CODEX=off ESQ_TELEMETRY=0, scratch copy of tests/smoke/fixtures/seed): esq expertise calls 0 (the only mention is the SessionStart note); no plan file written — the run stopped before planning to ask, because the seed holds no app to install (options: wrong folder / build a mobile app here / other); plan Expertise items: none (no plan); 157,765 total tokens (6 input, 42,308 cache creation, 113,773 cache read, 1,678 output), 17.1 s API, 3 turns, terminal_reason completed

**Decided for you:**
- architecture: `--describe` is accepted only with `--all` and refused alone (usage error), never silently ignored — the description is a catalog field, not a match field — undo: drop the `describe && !all` guard in plugin/lib/cli.mjs and its assertion in tests/cli/expertise.test.mjs

**Surprises / decisions made during execution:** - Task 1.5's planned wording (`lists every other domain with what it covers`) put the header at 305 characters, over HEADER_MAX 300, which the plan holds unchanged; reworded to `lists the others with what each covers` (299). Repairs 1/3.
- Task 1.1: the before-arm did not reach a plan file. On the seed (a one-function greeting module) /esq:plan judged the request had nothing to stand on and stopped with a question, so 'before the plan file was written' is vacuous: no expertise call happened at all before that stop. The arm left a full stream (result event, completed), so it is not a harness failure and earns no re-run.
- `setsid` forked and returned at once, so the background launcher's end timestamp is not the run's; elapsed is taken from the stream's result event.

**Backlog candidates:** None.

**For Phase 2:** 1. Wired: `esq expertise match --all --describe [--paths -]` (refused without `--all`) and `esq expertise outline <esq:name>…` → `{ skills: [{ id, ageDays, stale, sections }], unread }`; the shared block in Phase 2 calls these.
2. Task 2.6's plan arm on this seed will likely stop before writing a plan again, as the before-arm did (the seed has no app). The keep/revert rule's 'plan arm's **Expertise:** items name one' may then be unmeasurable: judge the reads before the stop, and report the items half as not observed rather than missed. The before-arm met no part of the target, so the gap is reproduced on reads.
3. The session header is at 299 of 300 characters: any further word there needs a bound change, which the plan does not buy.

### Phase 2 — completed 2026-12-14

**Plan committed at:** 29d954c

**Commits:** ae479b6, c7b22eb, fb6bd51, f141288, e8a2535

**Verified:** e8a25359412f70c0133585758582389482011e71
- `./scripts/audit.sh`

**What got built:** One shared block, shared:expertise-by-subject, now carried by grill, work, ui and plan: they choose expertise from the described catalog by what the request sets out to do, read the chosen modules by section (at most 5 modules and 32 KB), and name what they read and left aside in one line. Grill and ui briefs record the choice as an **Expertise:** line; plan inherits it (no --describe call) or runs the block itself. Work reads at most two modules, only at an inline verdict. The README's Expertise section explains how modules are chosen, when they are read, what they cost and why they stay files.

**Verification:**
- (auto) ./scripts/audit.sh — exit 0, 'Clean — 7 checks (product)', product suites passed within 120s; 28s wall-clock at e8a2535
- Task 2.4 acceptance: the four shared:expertise-by-subject copies (grill, work, ui, plan) hash identically, sha256 41afceec…d0c1, byte-identical
- check-structure.sh run after each task: clean (24 commands, 30 expertise modules, README coverage)
- Task 2.6 plan after-arm (one billed run, `/esq:plan permettre d'installer l'application sur téléphone depuis les stores`, opus, ESQ_CODEX=off ESQ_TELEMETRY=0, scratch copy of tests/smoke/fixtures/seed): esq expertise calls 0; no plan file written — it stopped in preflight to ask, because the seed holds no app to install (wrong folder / build the app from scratch / other), before the investigation wave that carries the catalog call; modules read none; no Expertise line (no plan); 214,834 total tokens (8 input, 44,305 cache creation, 168,806 cache read, 1,715 output), 18 s wall, 4 turns, terminal_reason completed
- Task 2.6 grill after-arm (one billed run, `/esq:grill let people install this app on their phone from the stores`, same settings): esq expertise calls in order — match --all --describe --paths - (lib/greet.mjs, check.mjs), match --all --describe --paths - again plus outline esq:capacitor-android esq:capacitor-ios, outline esq:store-review esq:store-releases, read esq:store-review 0 1 2 3 4 · esq:store-releases 0 1 · esq:capacitor-android 0 1 3 · esq:capacitor-ios 0 1 2; all before its first question; report line 'Expertise: read esq:store-review, esq:store-releases, esq:capacitor-android, esq:capacitor-ios · left aside esq:mobile-security (no sign-in, tokens or deep links to protect), esq:i18n-fr-en (only matters if B-001 comes into scope)'; its questions used store-review facts (Apple 4.2, Play 12-tester rule); 466,337 total tokens (20 input, 51,671 cache creation, 410,582 cache read, 4,064 output), 48 s wall, 9 turns, terminal_reason completed
- Keep/revert rule applied — branch 'missed on either arm': the grill arm met the target (store-review and both capacitor modules read by section before the first question), the plan arm did not (no expertise read before its stop; its Expertise items are not observed because no plan was written). The change is kept; B-251 stays open with the named next lever: move the catalog call into /esq:plan's first batch. The cost branch does not apply (it requires the target met); the plan arm's +36% over the before-arm (214,834 vs 157,765) is reported, not acted on. No further paid run.
- Not observed by any run: a brief's line inherited by plan, and work's inline read

**Decided for you:**
- architecture: the shared block is placed at the top level of each skill (never inside a list) so the four copies stay byte-identical, and work and ui state their own differences (work: two modules, inline only; ui: the three UI modules read whole outside the cap) in a paragraph beside it rather than inside it — undo: edit the paragraph beside the block in plugin/skills/work/SKILL.md or plugin/skills/ui/SKILL.md
- architecture: plan's path-and-stack net modules are now read by section within the block's bound too, not whole as before, to match 'that command reads a module only by section' — undo: restore the `Read` the `file` wording in plugin/skills/plan/SKILL.md's expertise paragraph

**Surprises / decisions made during execution:** - Work: the expertise read became step 1 of the inline sequence, ahead of printing the routing block, so the routing block can name the module read (the acceptance); it is read-only, so the block still precedes any edit. Steps renumbered 1–7; no other file cites them.
- docs/MAINTAINING.md: its cost table is a historical 2026-08-19 subagent sample; of the four skills only /esq:work has a row, and this unit measured no work run, so no row was updated.
- README cost figure: the described catalog measured 19,848 bytes today (7,919 unflagged), written as 'about 20 KB, some 5,000 tokens' rather than the plan's ~3,000-token estimate.
- Plan arm: as Phase 1 predicted, the seed stops /esq:plan in preflight before the investigation wave, so the plan arm cannot show subject choice on this seed whatever the skill text says; the named lever (catalog call in the first batch) is what would reach it.
- The two after-arms ran in parallel, each in its own scratch seed copy.

**Backlog candidates:** None.

**For Phase 3:** Last phase. B-251's verdict for landing: kept, target met on the grill arm only; next lever is moving the catalog call into /esq:plan's first batch.
