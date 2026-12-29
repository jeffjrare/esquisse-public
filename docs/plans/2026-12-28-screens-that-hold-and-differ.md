# Screens that hold real data, welcome a newcomer, and come from two real choices

**Branch:** esq/screens-that-hold-and-differ

**Origin:** main

**Reviewed at:** 60225602eeca520542c789e6064d12c223f0fa76

## Context
`/esq:ui` and `/esq:build` now hold a screen to a floor (contrast, layout, generic signs) and to the picked direction, but only with the data someone happened to have on hand. Three gaps remain, all Open in the backlog: nothing feeds a built screen a plausible worst case (B-255), "empty" covers a brand-new account and a filter with no result as if they were one screen (B-238), and "the two directions must differ" is judged by the model that drew them (B-256).

What exists: `gate.mjs` reads each address and reports failures and signs (`D-ui-gate-signs-never-fail`). It reads sideways scroll of the page, but a line cut by its own box is skipped in `covers()` with nothing said, and a line running out of its card is not read. `pair.mjs` is the precedent for a second script reusing the gate's browser kit.

## Goal
A person using a product built through esq meets screens that stay readable with long, missing and very large values and that tell a new account what to do first; and the owner picking a look is shown two directions that a script, not only their author, found different.

## Done looks like
- On a screen built by `/esq:build`, a very long name, an unbreakable email, a missing optional field and a very large count stay readable. The log says which values were tried on which screen, what broke and was fixed, and which screens could not be tried and why.
- A new account opening a screen that holds nothing yet reads what will appear there and has the one action that starts it. The owner can open that state from the comparison page before choosing a direction.
- When two directions share a ground, colour family, typeface class or first-screen composition so closely that fewer than two of the four differ, the owner either never sees that pair or reads, beside it, why it was kept. On a redesign, at least one direction departs from today's screen by the same measure, or the page says why not.
- None of this stops a run.

## Approaches considered
**A. Worst data entered through the app's own data path, read by the existing gate run; closeness read by a small script beside `pair.mjs`.** The user gets breaks that real people would cause. Cost: one seeded record per screen inside the walk's sign-in, no extra gate run, and one short browser launch when two directions are drawn. Limit: a screen whose data cannot be seeded stays untried, and says so.

**B. The gate rewrites the text of the rendered page with long strings.** Structurally different: no seeding, works anywhere. It loses because it cannot tell data from fixed labels, so it reports breaks nobody can cause, and it cannot produce a missing field or a changed count. The public skill B-255 comes from forbids it for the same reason: change the data, never the component.

**C. A fingerprint log per project, as hallmark keeps (`.hallmark/log.json`).** It loses because the committed direction sources (`docs/plans/*.ui/*.html`) already hold every past direction: a log would be a second copy to keep true.

## Recommendation
Approach A, owned by the `ui` and `build` skills and `plugin/skills/ui/references/`. No CLI change.

- **Worst data is plausible or schema-backed, one record mixed among ordinary ones** (emilkowalski/skills `break-ui`, checked 2026-12-28): a real naming pattern or the limit the schema accepts, never `aaaa`. It is in place before the gate runs, so the one run already owed reads it, and gone before the pair is made, so it never reads as drift.
- **The gate gains one sign, `cut-text`**, for a line cut by its own box or running out of the painted box that holds it. A sign, not a failure: truncating can be a choice, and an ellipsis or a line clamp is one, so neither is named.
- **First use is its own state**, beside empty, loading and error, only on a screen a new account reaches before it holds anything.
- **`apart.mjs` compares two rendered first screens on four axes** and names a pair differing on fewer than two. The information is a sign for the author to act on, never an exit code (`D-ui-gate-signs-never-fail`). It is a separate script because it takes a pair of screens, where the gate judges each address alone.
- **B-256 asks for a comparison with "the last one delivered for the project"; this plan makes that today's screen**, and requires a departure from only one of the two directions. A rule that every direction differ from the last would push a second slice of the same app away from its own look. In `--greenfield`, where no app exists, an earlier picked direction of the project stands in when there is one.

## Phases

### Phase 1 — A built screen holds the worst real data and welcomes a new account
- **Goal:** the build walk tries each screen with plausible worst data and ships a first-use state, and a direction shows that state before it is chosen.
- **Files touched:** `plugin/skills/ui/references/gate.mjs`, `tests/cli/ui-gate.test.mjs`, `tests/fixtures/ui-gate/worst-case.html`, `plugin/skills/build/references/ui.md`, `plugin/skills/ui/SKILL.md`, `plugin/skills/plan/references/screens-and-manual-steps.md`, `plugin/skills/review/SKILL.md`, `plugin/expertise/forms-and-failures.md`, `docs/guide/commands.md`, `README.md`
- **Expertise:** `esq:forms-and-failures`, `esq:testing-pitfalls`; project skills `skill-authoring` and `plugin-runtime`
- **Tasks:**
  - Task 1.1: `feat(ui): name text its own box cuts or lets out`. `gate.mjs` gains the layout sign `cut-text`, measured in the page and judged in `classifyLayout`. Named: a visible line of text whose painted extent passes, by more than 1 px, the nearest ancestor that clips it (`overflow` hidden or clip), or the nearest ancestor painting a background or border that is meant to hold it. Not named: `text-overflow: ellipsis` and `-webkit-line-clamp`, text inside a box that scrolls, a visually hidden label, text positioned out of flow (a badge on a corner), running animation. The value says which side and by how many pixels. The header comment, `SIGNS` and `ui/SKILL.md`'s "three layout reads" follow. One test covers the two named cases and the near misses in one pass, as its neighbours do. The fixture `worst-case.html` holds a card with an email running out of it, a name cut with no ellipsis, and a third cut with one; its page never scrolls sideways.
  - Task 1.2: `feat(build): walk each screen with worst-case data`. In `build/references/ui.md`, before the gate paragraph's run: for each built screen that shows data, put one worst record among ordinary ones, through the path the data really takes (the project's seed or fixture, or its API with the walk's test account), on a local or test environment only, never by editing the page and never by changing an existing record. Its values are the ones this screen shows, among: a long real name, an unbreakable email or identifier, a one-letter name, each optional field missing, a count or amount at its realistic largest and a count of exactly 1, and the longest label among the app's languages. Each is plausible or the limit the schema accepts; a field with no limit anywhere is one line in the log. The address given to the gate shows that record (its page, filter or scroll position included), and the walk confirms the values are on screen in the same session before counting the screen as tried: a record hidden by paging, a filter or a virtual list leaves it untried. The gate run already owed then reads those screens; the walk also looks at each once for what no script reads (an orphaned dash, "1 items", `undefined`). A break is fixed in this phase, in two rounds at most that spend no repair edit; one still there is named as left in Verification and never pauses or fails the phase, a gate failure only the worst values cause included. `cut-text` on a worst value is fixed or lifted with the reason. The records are out while a pair image is made and back for any gate rerun a drift correction causes, so each screen's last gate read is with the worst data in; they are removed when the walk ends, whatever it found. When the data can only be stubbed in the walk's own driver, look there and say the gate did not read it. A screen with no way in is named untried, with the reason, in Verification: never passed, never a stop. The entry's Verification carries one line per screen: values tried, what broke, what was fixed.
  - Task 1.3: `feat(ui): design and build the first use of a screen`. First use is what a new account sees on a screen before it holds anything: it says what will appear here and what that does for them, in the product's own words, and offers the one action that starts it. It is not the filtered-to-nothing state, not the state after deleting the last item, and not a tour. The build tells it from the others by a fact the app holds (nothing was ever created here), never by an empty list alone; an app that holds no such fact shows one empty state that serves both, and the log says so. A screen a new account cannot reach empty (settings, a landing page) owes none, said in one line. In `ui/SKILL.md`: Pass 1's states read, item 5 of the gate with the address `?state=first-use`, the greenfield rule (its wording is **Proposed copy** when the source gives none), the comparison page (a link opening each direction on that state; no capture, so no bound moves), and the brief's `## User-facing flow` and `## Done looks like`. In `build/references/ui.md`: "Ship every state the plan named" adds it, and a screen whose plan forgot it gets it when a new account can reach it empty. `gate.mjs`'s item 5 wording, `plan/references/screens-and-manual-steps.md` (the empty bullet names the new account's first action), `review/SKILL.md`'s first state bullet and `esq:forms-and-failures` § The states of a screen follow.
  - Task 1.4: `docs(guide): first use and worst-case data`. The guide's `/esq:ui` and `/esq:build` rows, its interface paragraphs, and the README line on planned UI states say what each command now does. The guide names `cut-text` in plain words.
- **Verification:**
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/worst-case.html --themes light` — exits 0 with `"failures": 0`, and `signs` holds exactly two `cut-text` entries, the email that runs out and the name cut without an ellipsis
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html --themes light` — exits 0 with `"failures": 0` and an empty `signs`: the new sign is quiet on a sound page
  - `(auto)` `node --test 'tests/cli/ui-gate.test.mjs'` — the classifier, reducer and session tests pass, the `cut-text` near misses included

### Phase 2 — Two directions that truly differ
- **Goal:** the owner chooses between two directions a script found different on at least two of four axes, or reads why a close pair was kept.
- **Files touched:** `plugin/skills/ui/references/apart.mjs`, `plugin/skills/ui/references/gate.mjs`, `tests/cli/ui-apart.test.mjs`, `tests/fixtures/ui-gate/takes.html`, `plugin/skills/ui/SKILL.md`, `docs/guide/commands.md`
- **Expertise:** `esq:visual-craft`, `esq:testing-pitfalls`; project skills `skill-authoring` and `plugin-runtime`
- **Tasks:**
  - Task 2.1: `feat(ui): read how far apart two directions are`. `apart.mjs <a.html>#<screen> <b.html>#<screen> [--today <file-or-url>[#<screen>]] [--width 390] [--session <file>] [--chrome <path>]`, on the gate's browser kit, in the light theme, over the first screen of each section. It prints each side's four values and, per pair, the axes that differ:
    - **ground**: dark, neutral light, tinted, coloured, from the section's painted ground;
    - **hue**: the family of the coloured paint covering the most area, or none; two hues under 30° apart are one, across 0° too;
    - **typeface**: the class of the headline's face, read from the generic at the end of its font stack (serif, sans, mono, other). Two headlines rendered in the same loaded face (`CSS.getPlatformFontsForNode`) are the same class whatever their fallbacks say;
    - **composition**: the order of what leads (headline, text, action, media, list, field; repeats collapsed), the headline's alignment, and the number of columns.
    `close` is true when fewer than two axes differ. An axis it cannot read (an image as ground, a stack with no generic) is listed `unread`; when that axis would decide, `close` is null and the pair is left to the eye, never passed. With `--today`, `departs` says whether at least one direction is not close to it. A missing section, a page that lands on another path or no Chrome exits 2; any read exits 0, close or not. The comparison is a pure exported function. `ui-apart.test.mjs` covers what would mislead an owner: a recolour alone is close, hues either side of 0° are one family, one loaded face under two different generics is one class, and an unread axis that decides gives null. `takes.html` holds three sections: one take, the same take recoloured, and one that differs in typeface and composition.
  - Task 2.2: `feat(ui): hold the two directions apart`. In `ui/SKILL.md`, whenever two directions are drawn except in a targeted run that keeps the look: each take of the sketch sheet is its own `<section id>`, and `apart.mjs` runs once on the two picked takes, before anything is built, with `--today` set to the audited screen (in `--greenfield`, to the project's last picked direction source if one is committed, else omitted). A close pair, or two directions that both stay close to today, is answered there by picking another take or redrawing one, once. It runs once more, with the same `--today`, on the two finished centre screens. Three results are each answered there: a close pair, two directions that both stay close to today, and a null. The first two are corrected once on the matching axes the script names and read once again, or kept; a null is judged by eye. Whatever is still close, not departed or unread after that carries its reason beside the tension on the page and in the brief's `## Constraints & context`, as `**Set apart:**` with the axes that differ. The existing rule stays: a difference in colour alone is no choice, and a script reading "apart" never replaces the tension sentence. Exit 2 leaves it to the eye, said in one line. Two directions the user asked to compare for their journey may share a look: that is a reason, not a defect.
  - Task 2.3: `docs(guide): directions a script found different`. The `/esq:ui` row and the sketch-sheet paragraph say it in the owner's words.
- **Verification:**
  - `(auto)` `node plugin/skills/ui/references/apart.mjs 'tests/fixtures/ui-gate/takes.html#kraft' 'tests/fixtures/ui-gate/takes.html#kraft-blue'` — exits 0 with `close` true and `hue` the only axis that differs
  - `(auto)` `node plugin/skills/ui/references/apart.mjs 'tests/fixtures/ui-gate/takes.html#kraft' 'tests/fixtures/ui-gate/takes.html#board' --today 'tests/fixtures/ui-gate/takes.html#kraft-blue'` — exits 0 with `close` false, `typeface` and `composition` among the axes that differ, and `departs` true
  - `(auto)` `./scripts/audit.sh` — the product pass, which runs both UI test files itself and resolves every `references/` path, reports clean

## Rollout
- `(user)` Publish it with `./scripts/update.sh` once `main` carries it: until then no other project's session runs any of this.

## Risks
- **Pre-mortem: the worst-data walk is skipped as "could not be seeded".** Seeding is the one costly step. Task 1.2 answers it by naming the ordinary paths in and requiring the untried screen and its reason in the log, where review and the owner read it.
- **The real outcome is unproved here.** This repository renders no product screen. The first UI build and the first two-direction run after release are the observation; they gate nothing.
- **`cut-text` could be noisy** on decorative overflow. The near misses in Task 1.1 are the known ones; it stays a sign, liftable with a reason.
- **The typeface axis is coarse:** a slab and a book serif are one class. It errs towards calling a pair close, which costs one look, never a stop.
- **A read that skips silently looks like a pass (L-bde8b079bc).** `cut-text` fills one such hole in `covers()`; `apart.mjs` answers null rather than a guess.
- **Sameness across projects is not read:** esq would need a log outside the repository. Not planned.
- No `(manual)` step: no phase renders a product screen, and the fixtures are read by script.

## Open questions
None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-28

**Plan committed at:** 06f9675

**Commits:** 98aea36, 6e1311a, e33f5a3, f913627

**Verified:** f913627ca1858967669088b74bc84cebb74efb1c
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/worst-case.html --themes light`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html --themes light`
- `node --test 'tests/cli/ui-gate.test.mjs'`

**What got built:** The UI gate names text its own box cuts or lets out (`cut-text`, a sign). The build walk tries each screen that shows data with one plausible worst record, and first use is its own state in ui, build, plan, review and the forms-and-failures module, reachable from the comparison page.

**Verification:**
- (auto) gate.mjs on worst-case.html, light — exit 0, `failures` 0, exactly two signs, both `cut-text`: the email runs out by 82 px at the right of its card, the name is cut by 96 px with no ellipsis; the name with an ellipsis is not named
- (auto) gate.mjs on clean.html, light — exit 0, `failures` 0, `signs` empty
- (auto) node --test 'tests/cli/ui-gate.test.mjs' — 26 pass, 0 fail; the new test catches a real break going unnamed or a chosen cut being named, and was seen red with each guard tried removed
- Extra: check-structure.sh and check-plugin.sh clean. Whole audit not run here: the change stays in the ui gate and skill prose, and Phase 2 runs it as the plan's last phase

**Surprises / decisions made during execution:** - A line clamp excuses only the lines it drops: a word cut at the side of a clamped box shows no ellipsis, so it is still named. Likewise an ellipsis excuses only the box's own inline text, since a flex box never draws one.
- Text wholly outside a clipping box (a carousel's next slide, a later paragraph) is reported `unresolved`, one entry per box, never passed in silence (L-bde8b079bc).
- A line's height is read from its letters, not the font's full rectangle, so a tight heading in a clipping box is not named.

**Backlog candidates:** None.

**For Phase 2:** 1. `gate.mjs` exports `openBrowser`, `openTab`, `hex`, `sleep`, `strayed`, `toUrl` and the page kit `__esqGate`, which now also has `lines()`; `oklch` is still private and apart.mjs's hue axis will need it exported. 2. `ui/SKILL.md` now says four layout reads and `?state=first-use`; the comparison page has a second link per direction. 3. Nothing brittle: the gate fixtures all kept their earlier failure counts.

### Phase 1 — reverified 2026-12-29

**Reverified by:** screens-that-hold-and-differ-fixes item 1

**Verified:** 06401fd3236cadee294b5bfb0371808797f0da09
- `node --test 'tests/cli/ui-gate.test.mjs'`

### Phase 2 — completed 2026-12-28

**Plan committed at:** 9a6b06a

**Commits:** 01a34ed, ee40ace, e9c2b1a

**Verified:** e9c2b1a94d915decac76c19281fa8fecee24e108
- `node plugin/skills/ui/references/apart.mjs 'tests/fixtures/ui-gate/takes.html#kraft' 'tests/fixtures/ui-gate/takes.html#kraft-blue'`
- `node plugin/skills/ui/references/apart.mjs 'tests/fixtures/ui-gate/takes.html#kraft' 'tests/fixtures/ui-gate/takes.html#board' --today 'tests/fixtures/ui-gate/takes.html#kraft-blue'`
- `./scripts/audit.sh`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/worst-case.html --themes light`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html --themes light`
- `node --test 'tests/cli/ui-gate.test.mjs'`

**What got built:** apart.mjs reads the first screen of two directions, and of today's, on ground, hue, typeface and composition, and names a pair that differs on fewer than two. /esq:ui runs it on the two picked takes before building and on the two finished centre screens, and a pair still close reaches the owner with its reason.

**Verification:**
- (auto) apart.mjs kraft / kraft-blue — exit 0, `close` true, `hue` the only axis that differs
- (auto) apart.mjs kraft / board --today kraft-blue — exit 0, `close` false, `typeface` and `composition` differ, `departs` true
- (auto) ./scripts/audit.sh — exit 0, clean, 7 checks (product)
- Phase 1's three steps re-proved at the same commit: worst-case.html exit 0, 0 failures, the two `cut-text` signs; clean.html exit 0, 0 failures, no sign; ui-gate.test.mjs 26 pass
- ui-apart.test.mjs (5 tests, named by the plan) — each seen red with the rule it guards removed
- Extra, by hand: a gradient ground, a dark wrapper inside its section, a card grid, and a whole page as `--today` read as expected; a missing section exits 2. The landing-on-another-path refusal and `--session` reuse the gate's functions and were not run through apart.mjs

**Surprises / decisions made during execution:** The same rendered face counts as one class even when it is an installed font, not only a downloaded one: it is what the captures show. It errs towards calling a pair close.
- One small line above the headline, the page's own header and its navigation do not count in the composition: otherwise an eyebrow label added to a recolour would pass for a second difference.
- Hue is unread when an image or gradient covers more of the first screen than any colour family, and ground is unread on an image or gradient.
- The second read runs before the seven-item gate, so a correction is gated once.

**Backlog candidates:** None.

**For Phase 3:** Last phase. The first two-direction /esq:ui run after release is the real observation; it gates nothing.
