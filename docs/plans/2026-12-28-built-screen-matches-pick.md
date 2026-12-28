# The built screen matches the direction the owner picked

**Branch:** esq/built-screen-matches-pick

**Origin:** main

**Reviewed at:** 1ff862b32c20925af01a34a22845b53d95a9e5a0

## Context

The owner picks a direction from `/esq:ui`, `/esq:build` translates that direction's section into the project's components (`plugin/skills/build/references/ui.md`), and nothing ever puts the two side by side: the walk judges the result against `esq:visual-craft` alone. The gap between the pick and what shipped is the cause the roadmap records for the redesign judged drab. `gate.mjs` already runs in the build walk (B-237's first half, landed as `662a878`), but `/esq:review`'s UX pass never runs it, and neither command can open a screen behind sign-in, which is most of an ordinary app. Covers B-234 and the rest of B-237.

**Norm:** job — "see whether what was built is what I approved, and have what differs corrected". Percy: the Figma design and the application snapshot side by side on one review page (browserstack.com/docs/percy/visual-testing-workflows/figma/overview, 2026-12-28). Pixelay: the design against the live URL, as split view or overlay, behind a login included (hypermatic.com/tutorials/how-to-compare-websites-behind-a-login-with-figma-designs-using-pixelay, 2026-12-28). Applitools Eyes: the design frame as the baseline the build is judged by (applitools.com/solutions/figma, 2026-12-28). The shape below follows them: picked on the left, built on the right, same width and theme.

**Expertise:** esq:visual-craft, esq:testing-pitfalls

## Goal

When a screen was built from a picked direction, the owner gets one image of the pick beside the built screen, with every visible gap already corrected or kept for a written reason, and review reads the same floor on the built screens, signed-in ones included.

## Done looks like

- After a build of a screen that has a picked direction, one committed image shows the picked section on the left and the built screen on the right, at the same width and theme, and the build report links it.
- A gap nobody chose (hierarchy, composition, type, colour, a missing state or motion) is corrected in that phase. A gap kept on purpose is listed with its reason, and one the owner could have decided otherwise reaches them again at landing under *Decided for you*, with its undo.
- A gap still there after two correction rounds is named in the report as left, never hidden and never a stop.
- A screen behind sign-in is compared and measured like a public one when the walk can sign in with a test account; a read that ended on the login page never counts as a read of the screen.
- `/esq:review` reports a contrast, focus, touch-target, layout or reduced-motion failure on a built screen by element and width, without paying again for a read the build already recorded and nothing since has changed.
- With no browser, or an app that will not start, both commands say which comparison or gate read was not made and go on. A `(manual)` step the plan itself declares keeps its own rules.

## Approaches considered

- **A small script makes the pair, the model judges it (chosen).** `pair.mjs` opens both pages in one headless Chrome, writes one side-by-side image and prints the few values an eye misreads in a picture. The model names the drift and fixes it. Cost: one short script and one more Chrome launch per screen; the comparison itself stays judgment.
- **Prose only: the walk's driver captures both.** No code, but each run re-derives the isolation of one section, the matching width and theme and the composition, and the owner receives two loose captures. It is the improvised path `gate.mjs` was written to end.
- **Pixel difference against the direction.** Loses: a direction is translated into the project's own components with real data, so nearly every pixel differs, and even a faithful build differs by 2–3% on font rendering alone (dev.to/kosaki08/uimatch, 2026-12-28).
- **Attach the scripts to the walk's own browser** (Codex's counter-plan, for signed-in screens). Structurally different: measurement separate from browser ownership. Loses to a session file: common drivers expose no DevTools address, and the gate's resizing, forced states and reloads would disturb the page the walk is standing on. Its two cautions are kept: a login page never counts as coverage, and motion is observed live, not from a capture.

## Recommendation

`plugin/skills/ui/references/pair.mjs`, beside `gate.mjs` and sharing its browser code by import: the place `docs/ARCHITECTURE.md` § Components gives a deterministic read local to one skill's domain. It must not move into the CLI, parse or write a ledger, or issue a verdict on likeness.

- **Judgment stays the model's.** The script never says "matches"; it exits 0 when the image was written and 2 when it could not be.
- **What counts as drift.** A difference in hierarchy, composition, type, colour, states or motion that no recorded choice explains. These are not drift: different data, the project's own token or component standing for the mockup's value, a correction the gate required, a choice the plan or brief records.
- **Bound.** One image per screen, for its main state, in one theme; the other theme is compared by values alone. At most two correction rounds per phase, so at most three images read per screen. Rounds finish the task's own work: they spend none of the phase's three repair edits, and a gap left never fails the phase.
- **Signed-in screens.** Both scripts take `--session <file>`, in Playwright's storage-state shape (`cookies`, `origins[].localStorage`; playwright.dev/docs/auth, 2026-12-28), which a Playwright driver writes directly and a login request can produce.
- **Review reuses first.** It runs the gate only when no recorded read covers the screens at a commit nothing user-visible has changed since.

## Security notes

The session file is a live credential. It comes from a test account on a local or test environment, never the owner's own login; it is written under `<git-dir>/esq/`, which git cannot commit, readable by its owner alone, and removed when the walk ends. The scripts send each cookie only to the domain it names and each `localStorage` entry only to its own origin, and never print a cookie or storage value, in an error included. The committed image shows the test account's data only: the existing rule on secrets and personal data in captures (`manual-verification.md`) applies to it.

## Phases

### Phase 1 — The build puts the picked direction beside the built screen and closes the gap

- **Goal:** a build of a public screen from a picked direction ends with one committed pair image and no unexplained drift.
- **Files touched:** `plugin/skills/ui/references/pair.mjs`, `plugin/skills/ui/references/gate.mjs`, `tests/fixtures/ui-gate/direction.html`, `tests/fixtures/ui-gate/built.html`, `plugin/skills/build/references/ui.md`, `plugin/skills/build/references/manual-verification.md`, `docs/guide/commands.md`, `README.md`
- **Expertise:** `esq:visual-craft`; project skill `skill-authoring`
- **Tasks:**
  - Task 1.1: `gate.mjs` exports the browser code `pair.mjs` needs (find and launch Chrome, the DevTools client, address resolution) with its reads and exit codes unchanged. Its cleanup waits for Chrome to exit before removing the profile, so a run leaves no `esq-gate-*` directory behind (the gate half of B-258: a second script would double that leak). A non-text contrast failure names the width it first shows at and a reduced-motion failure the width it was read at, as the other failures already do.
  - Task 1.2: `pair.mjs <direction.html>#<screen> <built file-or-url> --out <png> [--width 390] [--themes light,dark]` navigates to the section by its hash, clips to that section whether the file stacks its sections or shows one at a time, and writes one PNG: picked left, built right, labelled, same width, first theme given, each side cut at 2,700 px with the cut named. A side that renders the same in light and dark while the other changes gets an `unresolved` entry, so an app that switches theme by a class is never labelled with a theme it did not show. It prints one JSON object: the image path, the width and theme, `cut`, the address each side landed on, and per theme the values of each side (font families, font sizes, ground colours, the filled controls' colours, corner radii) with `differs` naming the kinds that do not match. A section that does not exist or renders at zero size, a page that does not load and a missing Chrome exit 2 with the cause, and no image is written. `direction.html` holds two sections; `built.html` renders the first with a different ground colour, a smaller heading and its action moved below the list.
  - Task 1.3: `build/references/ui.md`, after the gate paragraph, gains the comparison for each screen built from a `**Direction source:**`: run `pair.mjs` against the picked file's section, at the width the brief captured the directions at (390 when it does not say) and in the theme the app really shows, passed as the only theme when `unresolved` says it does not follow `prefers-color-scheme`, with the image written into `docs/plans/<plan-stem>.assets/`. Look at it, name each difference in hierarchy, composition, type and colour, then compare states and motion by driving the built screen against the section's source, since an image shows neither. The paragraph carries the Recommendation's definition of drift and its bound: fix all drift of a round in one commit, rerun the pair and the gate on the screens it touched, two rounds at most. The entry's Verification names, per screen, the image, the differences kept with their reasons and any left. A kept difference the design hat could have chosen otherwise is a *Decided for you* line with its undo. An unreadable direction source keeps its existing Surprises line; exit 2 states the comparison not made. A screen with no direction source runs nothing. `manual-verification.md` says the pair is the capture of that state, so no second one is taken for the log. The guide's `/esq:build` row and its paragraph on `build` say what the owner now receives; the README row is changed only if its wording no longer holds.
- **Verification:**
  - `(auto)` `node plugin/skills/ui/references/pair.mjs 'tests/fixtures/ui-gate/direction.html#orders' tests/fixtures/ui-gate/built.html --out "${TMPDIR:-/tmp}/esq-pair-orders.png"` — exits 0, names the image, and `differs` lists the ground colours and the font sizes in both themes
  - `(auto)` `node plugin/skills/ui/references/pair.mjs 'tests/fixtures/ui-gate/direction.html#no-such-screen' tests/fixtures/ui-gate/built.html --out "${TMPDIR:-/tmp}/esq-pair-none.png"` — exits 2, names the missing section and writes no image
  - `(auto)` `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html --themes light` — exits 0 with `"failures": 0`: the shared browser code still serves the gate
  - `(manual)` [repository checkout, right after the first pair command] Open `esq-pair-orders.png` with the file reader: the picked `orders` section alone is on the left, the built page on the right, both labelled and at the same scale, and the moved action and changed ground are visible

### Phase 2 — Signed-in screens are compared and measured like public ones

- **Goal:** the walk reads a screen behind sign-in with both scripts, and a login page is never mistaken for it.
- **Files touched:** `plugin/skills/ui/references/gate.mjs`, `plugin/skills/ui/references/pair.mjs`, `tests/cli/ui-gate.test.mjs`, `tests/fixtures/ui-gate/signed-in.mjs`, `plugin/skills/build/references/ui.md`, `plugin/skills/build/references/manual-verification.md`, `docs/guide/commands.md`
- **Expertise:** `esq:testing-pitfalls`; project skill `skill-authoring`
- **Tasks:**
  - Task 2.1: both scripts accept `--session <file>`: cookies are set before the first navigation, `localStorage` before any page script and only on its own origin. A file that cannot be read or is not that shape exits 2, naming the field and never a value. An address that settles on another path than the one asked adds an `unresolved` entry naming both paths, with or without a session; both verdicts also print each page's first heading, because an app can show its login form at the address asked. One test in `tests/cli/ui-gate.test.mjs` covers what needs no browser: a valid file read into cookies and per-origin storage, and a malformed one refused without echoing the secret it holds. `signed-in.mjs` serves, on a free local port, an `/orders` page that redirects to `/login` without its cookie and carries one control whose boundary falls under 3:1 from 768 px up; it runs the gate with and without the session, then the pair with it, prints one JSON verdict and exits non-zero when one of the three is not as described below.
  - Task 2.2: `build/references/ui.md` sends screens behind sign-in through both scripts with the session the walk signed in with (a Playwright driver's storage state, or the file a login request yields), under this plan's Security notes; the walk removes the file when it ends. What a file cannot carry (a sign-in kept in IndexedDB, a driver that cannot export its cookies) keeps today's read by driver, said in one line. Before a read counts, the walk checks that the landed path and the first heading are the asked screen's; anything else, a login form at the same address included, leaves that screen unread. The recipe used to sign in goes into the log's `For Phase N+1` note, without the secret, so review can sign in again. `manual-verification.md`'s "any screen the script could not open" stays true and is checked against the new wording. The guide's `build` paragraph says signed-in screens are covered with a test account.
- **Verification:**
  - `(auto)` `node --test 'tests/cli/ui-gate.test.mjs'` — the gate's classifier, reducer and session tests pass
  - `(auto)` `node tests/fixtures/ui-gate/signed-in.mjs` — exits 0: with the session the gate names the boundary defect on `/orders` at 768 and prints that page's heading; without it, `unresolved` says `/orders` landed on `/login`; the pair's built side landed on `/orders`; no output holds the cookie's value

### Phase 3 — Review reads the floor and the likeness on the built screens

- **Goal:** `/esq:review` names a floor failure or an unexplained gap from the pick on a built screen, reusing what the build already proved.
- **Files touched:** `plugin/skills/review/SKILL.md`, `docs/guide/commands.md`, `docs/guide/review-and-landing.md`, `README.md`
- **Expertise:** project skill `skill-authoring`
- **Tasks:**
  - Task 3.1: the UX & design pass opens with the recorded reads, decided per screen and per kind: a gate read, or a pair image, that the log's Verification holds for a screen stands while no path that can change what it renders has moved since that entry's commits, and a missing pair never sends a valid gate read back for another run. Only what is missing or stale runs: `gate.mjs` once over those screens and states, and `pair.mjs` once per such screen with a direction source, writing to the scratchpad since review writes no capture into the repository. It starts the app from the recipe the log's `For Phase N+1` note or the project's run skill gives: one attempt, and everything it started is stopped before the report. A signed-in screen gets a fresh `--session` file from the recorded recipe and its test account, under Phase 2's rules, check of the landed screen and removal included. No browser, no recipe or a failed start is one line saying which screens were not read, never a finding and never a stop.
  - Task 3.2: the same pass says what becomes a finding, and the guide follows in the same commit. A gate failure is a 🟢 naming element, width and theme, with the gate command as its verification, or a 🟡 when its repair needs a design. An unexplained gap from the picked direction is a finding too, 🟢 when a token or a style closes it and 🟡 when the composition changes; it is not taste, because the owner chose the direction. A gap the log keeps with a reason is answered, and one it lists as left is a finding. A sign neither fixed nor lifted is one fact line, per `D-ui-gate-signs-never-fail`. The guide's `/esq:review` row and `review-and-landing.md` say so; the README row is changed only if its wording no longer holds.
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — the product pass, which runs `tests/cli/ui-gate.test.mjs` itself and resolves every `references/` path, reports clean

## Rollout

- `(user)` Publish it with `./scripts/update.sh` once `main` carries it: until then no other project's session runs the comparison.

## Risks

- **Pre-mortem: the pair is made and the model waves the drift through** ("translated into our components"), so the owner still finds the gaps on their phone. Answer: drift has a definition with a closed list of what is not drift (Task 1.3), each kept gap is written with its reason and reaches the owner under *Decided for you*, and review opens the image with fresh eyes (Task 3.2).
- **The real outcome is unproved here.** This repository renders no product screen. The first UI build after release is the observation: gaps named, corrected and kept, and the tokens the rounds cost. It gates nothing.
- **Two pages with different data look different.** The image cannot tell; the drift definition excludes it, and `differs` is information, never a verdict.
- **An app that switches theme by a class, not by `prefers-color-scheme`,** shows one theme on both reads, as the gate has today. The pair says so, and a session file whose `localStorage` carries the theme choice covers it one theme at a time.
- **A new read that skips silently looks like a pass (L-bde8b079bc).** Every case the scripts cannot read names itself: a missing section, a cut, another address.
- **B-258 keeps its other half:** the directories `tests/cli/gate.test.mjs` leaves are untouched, so the row stays open.
- `docs/SPEC.md` and `docs/ARCHITECTURE.md` are refreshed by their own commands.

## Open questions

None.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-28

**Plan committed at:** 793f2ad

**Commits:** 5d14f40, 921806d, f7cda68

**Verified:** f7cda686a8e5b32e314f16c88f970c36a08d2115
- `node plugin/skills/ui/references/pair.mjs 'tests/fixtures/ui-gate/direction.html#orders' tests/fixtures/ui-gate/built.html --out "${TMPDIR:-/tmp}/esq-pair-orders.png"`
- `node plugin/skills/ui/references/pair.mjs 'tests/fixtures/ui-gate/direction.html#no-such-screen' tests/fixtures/ui-gate/built.html --out "${TMPDIR:-/tmp}/esq-pair-none.png"`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html --themes light`

**What got built:** pair.mjs writes one image of a picked direction's section beside the built page and prints the values that differ; the build walk now runs it on public screens, corrects unexplained drift in two rounds at most and records what it kept. gate.mjs shares its browser code and leaves no Chrome profile behind.

**Verification:**
- (auto) pair.mjs on direction.html#orders and built.html — PASS: exit 0, image named, `differs` lists fontSizes and grounds in light and in dark
- (auto) pair.mjs on #no-such-screen — PASS: exit 2, names the missing section, no image written
- (auto) gate.mjs clean.html --themes light — PASS: exit 0, "failures": 0
- (manual) [repository checkout, right after the first pair command] PASS, observed 2026-12-28 at f7cda68 by opening the image with the file reader: the `orders` section alone on the left, the built page on the right, both labelled 390 px and light, same scale, the action moved under the list and the ground changed from cream to blue. [Pair image](2026-12-28-built-screen-matches-pick.assets/orders-pair.png)
- Beyond the plan's steps: tests/cli/ui-gate.test.mjs 24 pass; the gate's output on its five fixtures is byte-identical before and after the refactor (none of them has a non-text or reduced-motion failure; a scratch page showed both now name their width); seven gate and pair runs left no esq-gate-* directory. scripts/audit.sh was not run: it is the last phase's step.

**Surprises / decisions made during execution:** - pair.mjs also names, in `unresolved`, a panel that scrolls inside itself (an app shell), because the image stops where the panel does (L-bde8b079bc).
- A side that does not follow prefers-color-scheme is labelled `theme unknown` in the image, not with the theme asked for.
- A Chrome that cannot be spawned now exits 2 with its cause; it used to crash the gate with an uncaught error.
- The README row for /esq:build still holds and was not changed.

**Backlog candidates:** None.

**For Phase 2:** 1. Both scripts open pages through `openBrowser` and `openTab` in gate.mjs: `openTab`'s `load` is the one place to set cookies and localStorage before navigation.
2. The guide's `Did it build what you picked?` paragraph (docs/guide/commands.md) says a screen behind sign-in is not compared yet, and build/references/ui.md limits the pair to screens reached without signing in: Phase 2 rewrites both.
3. pair.mjs runs main() on import, unlike gate.mjs: put anything a unit test must import in gate.mjs.

### Phase 2 — completed 2026-12-28

**Plan committed at:** d588984

**Commits:** 91685bc, 5524d9b

**Verified:** 5524d9b34c781e8e22f0d54217d4c8dde7ceaa85
- `node --test 'tests/cli/ui-gate.test.mjs'`
- `node tests/fixtures/ui-gate/signed-in.mjs`

**What got built:** gate.mjs and pair.mjs open screens behind sign-in with --session, a Playwright storage state, print each page's first heading and mark an address that settled on another path as unresolved. The build walk now sends signed-in screens through both, with a test account's session kept under <git-dir>/esq/ and removed when the walk ends.

**Verification:**
- (auto) node --test 'tests/cli/ui-gate.test.mjs' — PASS: 25 pass, 0 fail
- (auto) node tests/fixtures/ui-gate/signed-in.mjs — PASS: exit 0; with the session the gate names the button boundary 1.37:1 @768 and the heading of /orders; without it, unresolved says /orders landed on /login; the pair's built side landed on /orders; neither secret appears in any output
- Beyond the plan's steps: the new session test (catches a refusal that quotes the credential) was seen red with the parser's own message let through; a scratch probe on local hosts showed a host-only cookie stays off subdomains, a Secure cookie reaches http://localhost, and localStorage is set before page scripts on its own origin alone; the gate's output on four fixtures differs from before only by the heading line; check-structure.sh and check-plugin.sh clean. scripts/audit.sh was not run: it is the last phase's step.

**Surprises / decisions made during execution:** - The other-path check also compares the route after #/ (a hash-router app shows its login at /#/login) and the host, and ignores a trailing slash.
- Cookies are set once per browser and a localStorage key the app already wrote is kept, so a token the app renews during the run is not put back to the old one.
- A sign-in kept in sessionStorage is not carried by a session file either; build/references/ui.md names it beside IndexedDB.
- The fixture's page also needs its localStorage entry to show its heading, so both halves of the session are proved.
- The README row for /esq:build still holds and was not changed; the guide's build row neither, only its two paragraphs.

**Backlog candidates:** None.

**For Phase 3:** 1. The rules review must follow for a signed-in screen are in build/references/ui.md, § "Screens behind sign-in go through both scripts": where the file goes, its removal, and the check of the landed path and heading before a read counts.
2. In the verdicts, a wrong landing is an `unresolved` entry (gate: id `address`, element the asked path, value `landed on …`; pair: a string `built, <theme>: … landed on …`); the heading is `files[].themes.<theme>.heading` in the gate and `headings.built` in the pair.
3. A gate run on a login page can exit 0: exit 0 alone never proves the asked screen was read.

### Phase 3 — completed 2026-12-28

**Plan committed at:** 5a8eb58

**Commits:** 1fecf31, 4e3c1f3

**Verified:** 4e3c1f3421be2f88df3b36e5b83a08baf14e7949
- `./scripts/audit.sh`
- `node plugin/skills/ui/references/pair.mjs 'tests/fixtures/ui-gate/direction.html#orders' tests/fixtures/ui-gate/built.html --out "${TMPDIR:-/tmp}/esq-pair-orders.png"`
- `node plugin/skills/ui/references/pair.mjs 'tests/fixtures/ui-gate/direction.html#no-such-screen' tests/fixtures/ui-gate/built.html --out "${TMPDIR:-/tmp}/esq-pair-none.png"`
- `node plugin/skills/ui/references/gate.mjs tests/fixtures/ui-gate/clean.html --themes light`
- `node --test 'tests/cli/ui-gate.test.mjs'`
- `node tests/fixtures/ui-gate/signed-in.mjs`

**What got built:** /esq:review's UX & design pass opens with the gate reads and pair images the build recorded, runs only the missing or stale ones after one start of the app, and reports a floor failure by element, width and theme and an unexplained gap from the picked direction as findings. The guide says so.

**Verification:**
- (auto) ./scripts/audit.sh — PASS: exit 0, clean, 7 checks, 28 s
- Earlier phases' steps re-proved at the same commit: the orders pair exits 0 with fontSizes and grounds in differs in both themes; the missing section exits 2, is named and writes no image; the gate on clean.html has 0 failures; node --test tests/cli/ui-gate.test.mjs 25 pass; signed-in.mjs verdict pass
- Not observed: the new review pass itself was not run on a product screen, since this repository renders none (see Risks)

**Surprises / decisions made during execution:** - Review loads build/references/ui.md for how the scripts are called and when a signed-in read counts, only when a read is owed, rather than carrying a second copy of those rules.
- The screens read are those the diff under review can change, so a delta review does not read the whole unit again.
- The bound review announces now names the one possible start of the app.
- A finding's verify command reaches gate.mjs through the esq on PATH, because a brief is run outside the skill's own directory; the structure check refused its first spelling before the commit, and it was respelled.
- The README row for /esq:review still holds and was not changed.

**Backlog candidates:** None.

**For Phase 4:** Last phase. The first UI build and review after release are the observation: gaps named, corrected and kept, and what the rounds cost.
