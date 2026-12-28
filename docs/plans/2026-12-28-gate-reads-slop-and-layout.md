# The UI gate reads the generic defaults and the layout defects a visitor meets

**Branch:** esq/gate-reads-slop-and-layout

**Origin:** main

**Reviewed at:** 831ff207d7b3087b13219740c905bd85d1f5069b

## Context

`plugin/skills/ui/references/gate.mjs` reads the accessibility floor of a rendered screen (contrast, focus, targets, horizontal scroll at 400 px, reduced motion, states, names) at 390, 768 and 1280 px, for `/esq:ui`'s directions and for `/esq:build`'s UI walk. The signs that make a screen read as machine-made (`esq:visual-craft` § The generic defaults) and the layout defects a visitor meets are still judged by the model from a capture, on every run, and missed often enough that a homepage was called "AI slop" on 2026-12-14. Three public design skills read 2026-12-28 settle the same signs by script. Covers B-253 and B-254; B-237's review half stays its own row.

**Norm:** job — "know which parts of my screen look machine-made or break, without re-reading it by eye, and keep a sign I chose on purpose". hallmark: numbered gates in tiers, a reflex gate waived on the record with a reason, read statically and in a real browser at several widths (github.com/Nutlope/hallmark `references/gates.md`, 2026-12-28). impeccable: a deterministic detector with per-rule `ignore-value … --reason` (github.com/pbakaus/impeccable `skill/reference/hooks.md`, 2026-12-28). no-slop-design: `slop_lint.py` rule ids reported beside the review (github.com/agshinrajabov/no-slop-design, 2026-12-28). The shape below follows them: named signs, reported by element, lifted by a written reason.

## Goal

A direction `/esq:ui` shows, and a screen `/esq:build` ships, has had ten generic defaults and six layout defects read off the rendered page by one script at five widths, each fixed or kept with a written reason, so the owner no longer receives a screen carrying a sign nobody chose.

## Done looks like

- A direction or built screen that carries gradient text, a purple-to-blue gradient, a side stripe on a rounded box, a card in a card, zero-chroma neutrals, more than six font sizes, tracked uppercase labels, emoji as icons, a zero-offset coloured glow or three identical icon cards has each one named by element in the script's verdict, without the model looking for it.
- A sign kept on purpose stays visible in the verdict with the reason that was written for it; a sign with no reason never fails the run and never stops a command.
- A broken image, text painted under another element, or horizontal scroll at 320, 390, 768, 1280 or 1920 px fails the gate like a contrast failure does today.
- A headline or primary action below the fold at 1280 × 800, a button label on two lines, and text still invisible once the page has settled are named by element and width.
- On a built screen, this holds for every screen and state a fresh browser reaches without signing in, as the build walk's gate run does today.

## Approaches considered

- **One script, two tiers, observation apart from policy (chosen).** The page-side kit returns measurements; pure functions on the Node side classify them and one reducer assigns each finding to `failures` (exit 1, as today) or `signs` (never the exit code) and applies the lifts. Benefit: a sign cannot become a blocker by a caller's wording, and the classifiers are provable without a browser. Cost: about fifteen new reads in a 550-line script. The reducer is Codex's counter-plan, merged; it replaces the alternative first considered (classifying inside the page).
- **A second script for the signs.** Same reads, but a second Chrome launch per run and a second verdict for each caller to join. Loses on the stated bound.
- **Prose only, sharpened.** No build cost; it is today's state, paid again on every run and missed by eye.

## Recommendation

Extend `gate.mjs`, the bundled deterministic read `docs/ARCHITECTURE.md` § Components already places beside its one skill. It must not move into the CLI and must not parse or write any ledger.

- **Tiers.** `failures` gains broken images, covered text and horizontal scroll at every width. `signs` holds the ten generic defaults (`kind: "default"`) and the three heuristic layout reads (`kind: "layout"`: fold, wrapped label, hidden at rest). Heuristic reads stay signs because a false positive there would otherwise cost a repair loop nothing can close; an ambiguous read goes to `unresolved`, never passed.
- **Lifts.** `--lift <sign-id>=<reason>` moves that sign's findings to `lifted` with the reason, for that run. The caller records the reason where it already records a direction's choices (the brief, or the phase's Verification). A lift naming a failure id is refused (exit 2).
- **Cost bound.** One Chrome launch per run (unchanged). Per URL and theme: five widths instead of three for the per-width reads; the state matrix stays deduplicated by control signature; one extra viewport change (1280 × 800) for the fold read; no extra page load. `--widths` still narrows a run.
- **No scriptless reload.** Disabling scripts blanks every client-rendered app, so "hidden until a script runs" is read at rest instead: text at opacity 0 or `visibility: hidden`, in flow, with no CSS animation in `document.getAnimations()` driving it.
- Thresholds come from `esq:visual-craft` where it states one, else from hallmark's gates (2a, 3, 4, 22, 29, 67; checked 2026-12-28), and live as named constants at the top of the classifiers.

## Phases

### Phase 1 — The verdict gains a signs tier and reads the ten generic defaults

- **Goal:** a screen carrying a generic default has it named by element, never failing the run, liftable by a written reason.
- **Files touched:** `plugin/skills/ui/references/gate.mjs`, `tests/cli/ui-gate.test.mjs`, `tests/fixtures/ui-gate/signs.html`, `tests/fixtures/ui-gate/clean.html`
- **Expertise:** `esq:visual-craft`, `esq:testing-pitfalls`
- **Tasks:**
  - Task 1.1: gate.mjs exports its pure parts and runs `main()` only when invoked as a script (the guard `plan/references/adversary.mjs` uses); a `reduce()` assigns findings to `failures`, `signs`, `lifted` or `unresolved`, applies `--lift <id>=<reason>`, refuses a lift on a failure id, and the verdict carries `signs` and `lifted` beside `failures`; the exit code reads `failures` alone. Tests: a signs-only result exits 0; a lift keeps the evidence and the reason; a lift on a failure id is refused; an unknown id is refused.
  - Task 1.2: the page kit returns the measurements and Node-side classifiers name the ten signs (`gradient-text`, `purple-blue-gradient`, `side-stripe`, `card-in-card`, `zero-chroma-neutrals`, `font-sizes`, `tracked-caps`, `emoji-icon`, `coloured-glow`, `identical-icon-cards`), each with the element label and the measured value, read at every width given and reported once per element with the widths it shows at (`font-sizes` counted within one viewport). Classifier tests pair each sign with its near miss: emoji inside a sentence, a neutral shadow, nested layout boxes with no surface, an offset shadow, an uppercase wordmark above 15 px, a single-hue gradient. `signs.html` carries all ten, one of them (a seventh font size) only under 400 px, `clean.html` none; both switch theme on `prefers-color-scheme`.
- **Verification:**
  - `(auto)` `node --test 'tests/cli/ui-gate.test.mjs'` — the reducer and classifier tests pass
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/signs.html --themes light` — exits 0 with `"failures": 0` and a `signs` list naming all ten ids (thirteen once Phase 2 adds the layout signs to this fixture)
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html` — exits 0 with `"failures": 0` and an empty `signs` list in both themes

### Phase 2 — The gate catches the layout defects a visitor meets, at five widths

- **Goal:** a broken image, covered text or sideways scroll fails the gate at any of five widths; a buried headline, a wrapped button label and text hidden at rest are named.
- **Files touched:** `plugin/skills/ui/references/gate.mjs`, `tests/cli/ui-gate.test.mjs`, `tests/fixtures/ui-gate/signs.html`, `tests/fixtures/ui-gate/clean.html`, `tests/fixtures/ui-gate/layout-fail.html`
- **Expertise:** `esq:visual-craft`
- **Tasks:**
  - Task 2.1: default widths become 320, 390, 768, 1280, 1920; horizontal scroll is read at each width beside the existing 400 px read and counts as a failure; `broken-image` (an `<img>` with no source or one that did not decode, lazy images scrolled into view first) and `covered-text` (a text line whose start, centre or end point is painted by an opaque element that is neither its ancestor nor descendant; dialog and popover covers excepted, and a fixed or sticky cover excepted unless it is anchored to the top and covers the text at scroll zero, where no scroll can clear it; a translucent or clipped cover reported `unresolved`) are failures. `layout-fail.html` carries the three; `layout-fail.html` also hides its heading under a fixed header; `clean.html` gains a sticky header with its offset, a fixed bottom bar and an open dialog state that must not fail.
  - Task 2.2: three layout signs — `below-fold` (the first `h1` and the first filled button or link outside `header` and `nav` not fully inside 1280 × 800 at scroll zero; a page with neither reports nothing), `wrapped-label` (a button, tab or filled link with no block child whose label, inline children included, renders on more than one line, at any width), `hidden-at-rest` (as the Recommendation defines it; absolutely positioned and `pointer-events: none` elements excepted). `signs.html` gains one of each, its primary action below a filled header button and its wrapped label split by a `<strong>`; classifier tests cover a two-line card button with block children, a tooltip at opacity 0 and a scroll-driven CSS reveal as near misses.
- **Verification:**
  - `(auto)` `node --test 'tests/cli/ui-gate.test.mjs'` — the reducer and classifier tests pass, layout classifiers included
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/layout-fail.html --themes light` — exits 1 and names `broken-image`, `covered-text` and horizontal scroll at 320 among the failures

### Phase 3 — /esq:ui and the build walk read the verdict instead of judging by eye

- **Goal:** both commands fix or lift what the script names, stop re-reading those signs from captures, and the user documentation says what is now checked.
- **Files touched:** `plugin/skills/ui/SKILL.md`, `plugin/skills/build/references/ui.md`, `plugin/skills/build/references/manual-verification.md`, `plugin/expertise/visual-craft.md`, `docs/guide/commands.md`, `README.md`
- **Expertise:** `esq:visual-craft`; project skill `skill-authoring`
- **Tasks:**
  - Task 3.1: in `ui/SKILL.md`, gate item 4 becomes "the layout holds at every width" (no horizontal scroll from 320 to 1920 px, no broken image, no covered text) and the script paragraph names the five widths; a new paragraph after the seven items says each reported sign is fixed, or lifted with `--lift` and its reason carried into the brief's `## Constraints & context` and shown beside the direction on the published page; an unlifted sign never holds a direction back. `build/references/ui.md` and `manual-verification.md` say the walk fixes or lifts the signs the script names, records each lift's reason in the entry's Verification, and judges by eye only what the script does not read (composition, territory, signature). `visual-craft.md` § The generic defaults marks the ten the script reads. `docs/guide/commands.md`'s `/esq:ui` paragraph gains the signs, the layout failures and the five widths; `README.md`'s row is re-read and changed only if its wording no longer holds. One commit.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — the product pass, which runs `tests/cli/ui-gate.test.mjs` itself, reports PASS
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/signs.html --themes light --lift gradient-text="fixture: kept on purpose"` — exits 0, `gradient-text` appears under `lifted` with that reason and no longer under `signs`

## Risks

- **Pre-mortem: the signs are noisy, so the model lifts them all with a stock reason and the owner still gets a generic screen.** Answer: each classifier ships with its near miss (Tasks 1.2, 2.2), lifted reasons are shown beside the direction (Task 3.1), and the first real run is the 2026-12-14 homepage, counted before and after (outside this plan's `(auto)` steps: it needs that project).
- **Semantic signs guess.** "Card", "icon" and "primary action" are inferred from paint and geometry. A predicate that cannot decide reports nothing or `unresolved`; it never fails.
- **Five widths lengthen a run.** Bounded above; if a real `/esq:ui` run's gate time doubles, the per-width reads that cannot differ between 1280 and 1920 (contrast) are the first to restrict, a change inside `gate.mjs`.
- **Screens behind sign-in are not read.** The script opens a fresh profile; the build walk reads those screens from its own driver session, floors only (`build/references/ui.md`). Their signs stay judged by eye until the gate can take a session, which is B-237's ground.
- **Fixture steps need Chrome.** The three `gate.mjs` fixture steps exit 2 on a machine without one; the audit's suite does not depend on it.
- **`docs/SPEC.md` and `docs/ARCHITECTURE.md` describe the gate as it is today** and are refreshed by their own commands, not here.
- B-237's remaining half (the gate in `/esq:review`'s UI pass) is untouched.

## Open questions

None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-28

**Plan committed at:** 5d5f9af

**Commits:** 2d7f8a9, 6b7fac0

**Verified:** 6b7fac054eed847b617f079914bba7fad1fbac37
- `node --test 'tests/cli/ui-gate.test.mjs'`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/signs.html --themes light`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html`

**What got built:** gate.mjs names the ten generic defaults by element in a `signs` list beside `failures`, never failing the run; `--lift <id>=<reason>` moves a sign to `lifted` with its evidence and reason. The page kit returns measurements (`marks()`), and exported pure functions (`classifySigns`, `reduce`, `exitCode`, `parseArgs`) judge them.

**Verification:**
- (auto) node --test 'tests/cli/ui-gate.test.mjs' — 17 pass, 0 fail; 11 classifier guards loosened one at a time each turned the expected test red
- (auto) gate.mjs signs.html --themes light — exit 0, failures 0, signs names all ten ids; font-sizes shows at 390 only (its seventh size exists only under 400 px)
- (auto) gate.mjs clean.html — exit 0, failures 0, signs empty, in light and dark

**Decided for you:**
- design: pure white and pure black never count as zero-chroma neutrals, only the greys between them — neither has room for a tint, so naming them would flag nearly every page — undo: drop the 0 and 255 exclusions in classifySigns (plugin/skills/ui/references/gate.mjs)

**Surprises / decisions made during execution:** A refused lift (failure id, unknown id, missing reason) is refused by parseArgs rather than reduce(), so it exits 2 before Chrome is launched. zero-chroma-neutrals and font-sizes are one entry per page rather than per element: the first names the largest grey carrier and counts each grey, the second names the least used size's element. The side stripe is also read from an absolutely positioned ::before or ::after, the other common way it is drawn.

**Backlog candidates:** None.

**For Phase 2:** 1. A new failure id goes in FAILURES and a new sign id in SIGNS with kind `layout`; reduce() and --lift follow from those tables. A list on the per-theme `result` under a FAILURES id is counted automatically.
2. FAILURES findings carry no width field (the width is in the string); signs carry url, theme, width and key. A finding with `unresolved: true` lands in the verdict's top-level `unresolved`.
3. pageKit is serialized into the page, so it can use nothing from module scope; thresholds stay on the Node side. A two-theme run at three widths took about 6 s per fixture.

### Phase 1 — reverified 2026-12-28

**Reverified by:** gate-reads-slop-and-layout-fixes item 1

**Verified:** b8a92d7ee4381abb2103d109a246e0721cd3d657
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html`

### Phase 1 — reverified 2026-12-28

**Reverified by:** gate-reads-slop-and-layout-fixes item 2

**Verified:** e6468d7841b974b61f7b803a4e327a9e627d6dd4
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html`

### Phase 2 — completed 2026-12-28

**Plan committed at:** ad8ed86

**Commits:** 473e7c9, 45bdf76, 5cef737

**Verified:** 5cef737b75cdc0d5f2f5644990dbb49045dd36fb
- `node --test 'tests/cli/ui-gate.test.mjs'`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/layout-fail.html --themes light`

**What got built:** gate.mjs reads five widths (320 to 1920) and fails on a broken image, text painted under an opaque element, or sideways scroll at any of them; three liftable layout signs name a headline or primary action below 1280 x 800, a label on more than one line, and text hidden at rest.

**Verification:**
- (auto) node --test 'tests/cli/ui-gate.test.mjs' — 24 pass, 0 fail; 13 classifier guards loosened one at a time: 12 turned a test red, the 13th (skip link) survived, so its test was tightened (5cef737) and now reds
- (auto) gate.mjs layout-fail.html --themes light — exit 1, 4 failures: broken-image, covered-text on the h1 under the fixed header and on the overlaid paragraph, hscroll 36 px at 320 only
- Phase 1's fixture steps re-run on 45bdf76, the last commit to change gate.mjs or a fixture: signs.html exits 0 with 0 failures and all 13 ids; clean.html exits 0 with no failure, sign or unresolved entry in light and dark (8 s for two themes at five widths, about 6 s at three)
- With the exemptions removed, clean.html reports its dialog, bottom bar, tooltip, scroll-driven reveal and two-line card button, so the fixture does exercise them

**Surprises / decisions made during execution:** Two false failures already in the gate on main surfaced through the near-miss fixture and were fixed in 45bdf76: any opacity fade counted as spatial motion under reduced motion, because every keyframe carries an `offset` key, and an <svg> root's default black fill was judged as a painted icon. A <header> that contains the h1 is treated as the hero, not as the page's bar, so its button does count as the primary action. An inline child that a flex button turns into a block is still read as the label; two such children make a composed card. Hidden-at-rest is read before the gate scrolls, so at the widths after the first it finds only what stays hidden after that scroll.

**Backlog candidates:** 🐛 gate.test.mjs and gate.mjs leave their temporary directories behind on every run (same on main) — filed as B-258.

**For Phase 3:** 1. The new failure ids are `hscroll`, `broken-image` and `covered-text` (under files[].themes[], widths after the @); the new signs are `below-fold`, `wrapped-label` and `hidden-at-rest`, kind `layout`, lifted like the others. 2. `unresolved` can now hold covered-text entries: a translucent, clipped or image cover, and text scrolled out of an inner panel, which the gate does not read; the documentation should not claim that text is checked. 3. The fold read always runs at 1280 x 800, even when --widths narrows the run.

### Phase 2 — reverified 2026-12-28

**Reverified by:** gate-reads-slop-and-layout-fixes item 4

**Verified:** 43709e96287cf8b8cfd1a40939812cb824d1cb3a
- `node --test 'tests/cli/ui-gate.test.mjs'`

### Phase 3 — completed 2026-12-28

**Plan committed at:** 7b24d31

**Commits:** 28edb86

**Verified:** 28edb8669330fa8ce72990122d83444463e81943
- `./scripts/audit.sh`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/signs.html --themes light --lift gradient-text="fixture: kept on purpose"`
- `node --test 'tests/cli/ui-gate.test.mjs'`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/signs.html --themes light`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/layout-fail.html --themes light`

**What got built:** /esq:ui and the build walk fix or lift each sign the gate script names, carry the lift's reason into the brief, the page or the phase log, and no longer re-read those signs from captures; the visual-craft module marks the ten ids the script reads, and the guide documents the signs, the layout failures and the five widths.

**Verification:**
- (auto) ./scripts/audit.sh — exit 0, 7 product checks clean, 29 s
- (auto) gate.mjs signs.html --themes light --lift gradient-text=… — exit 0, gradient-text only under lifted with the reason 'fixture: kept on purpose', the 12 other signs still under signs; run just before the commit on the content it committed
- Earlier phases re-proved at 28edb86: ui-gate.test.mjs 24 pass, 0 fail; signs.html exit 0, 0 failures, 13 ids; clean.html exit 0, 0 failures, 0 signs in both themes; layout-fail.html exit 1 with broken-image, covered-text and hscroll 36 px at 320
- README.md's /esq:ui row re-read: its wording still holds, unchanged

**Surprises / decisions made during execution:** --lift covers every file of its run, so /esq:ui is told to run a direction on its own when only that one keeps the sign; otherwise the other direction's unchosen sign would be lifted with it. The brief template gains a **Signs kept:** line, so the build walk can tell a chosen sign from one nobody chose. The font-size sign had no line in the module's generic defaults (it lived under Typography only); one was added so all ten ids sit in one list.

**Backlog candidates:** None.

**For Phase 4:** No phase remains. The first real run named in the Risks, the 2026-12-14 homepage counted before and after, is still to be done in that project.
