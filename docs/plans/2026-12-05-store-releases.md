# Store releases: what each app store has, and the build cut only when the owner asks

**Branch:** esq/store-releases

**Origin:** main

**Reviewed at:** 6da0ff7a320a403cd5c2cc8dfcb4612a77003956

## Context
A project that wraps a web app in native shells ships to three targets on three clocks: the web follows every push, Play and
the App Store follow store builds through internal tracks, review queues, rejections and manual releases. In the project
this generalizes, that state lived in chat and memory notes. It cost a version number built twice for two commits, release notes cut from the last
build instead of the last live version (two builds' changes dropped), a submission nearly stacked on a pending review, and
five hand-written "check owed on the next build" notes. Once the state was written down it caused the opposite failure:
proposing a store build after every fix. esq has no ledger for any of it today. `/esq:land`'s rollout
(`plugin/skills/land/SKILL.md § Rollout`) stops on every `(user)` device check as NEEDS YOU, and `esq plan resolve-block`
accepts a carried line only when it starts with `(user) ` (`plugin/lib/cli.mjs` `validateManual`). Brief:
`docs/plans/2026-12-05-store-releases.brief.md`. Its three open questions were answered by the owner on 2026-12-05 and are
carried below as resolved decisions.

## Goal
In a project that ships to an app store, the owner can ask esq at any time what each store has live, in review and held,
what has been pushed since each live version, and which device checks wait on the next build. When the owner asks, esq cuts
a build with one version number and paste-ready notes per store and per listing language, and it never suggests when to
ship. A project without `docs/RELEASES.md` sees no change.

## Done looks like
Carried from the brief, sharpened only where it was unobservable:

- In a fixture repo with a ledger (Appendix B's shape, genericized), one `esq release status` call reports for each store
  the live version, the version in review with its day count, the batch since the live commit (subjects, `empty` flag),
  `notesBase`, owed checks, `holds` and `batchAge`. It carries no `offer`, `due` or `recommended` field.
- `esq release record app-store 1.2.15 submitted` refuses while 1.2.13 is `in-review`. `esq release record play 1.2.15 built
  --commit X` refuses when app-store 1.2.15 is already recorded at another commit.
- `/esq:land` on a plan with a `(store)` rollout step records `S-<id>` through `esq release owe`, reports `○ owed on the
  next store build — S-<id>`, and does not count it as NEEDS YOU. `esq release settle` then closes it, and the recorded
  `/esq:land … --from` finishes the rollout.
- `/esq:land` on a unit touching bundled paths prints the one batch fact line and nothing proposing a build, even when the
  batch is large and old or the unit fixes a crash in a live version. The skill text holds no instruction that could
  produce such a line, and the only release line it may print is the batch line (plus the push ask's `⚠ … in review`
  line when that applies).
- A project **without** `docs/RELEASES.md`: every existing suite and audit check passes unchanged, `esq validate` and
  `esq state` answer byte-identically, and no skill adds a line to any report or asks anything (harvest's stack detection
  aside).
- `/esq:release cut` on the fixture writes notes whose range starts at each store's own live commit, bumps the version
  once, commits, and stops at the push. `cut --at <earlier commit>` leaves later commits in the next batch.
- `esq release notes-check` refuses, naming store and locale: a missing `<en-CA>` block for Play, 501 characters in one
  Play language, `<fr>` instead of `<fr-CA>`, a missing English (U.S.) localization for the App Store, `**bold**`, and
  `B-767` in the text.

## Approaches considered
1. **A dedicated ledger module and one `esq release` verb group (chosen).** A new `plugin/lib/releases.mjs` owns the
   `docs/RELEASES.md` format (parse, atomic write), the closed state machine, the batch range and the notes guard.
   `cli.mjs` only dispatches to it and reuses its unit-rollout collection for `owe`. Skills gate every new line on the
   file existing. *Benefit:* every fact the owner reads is computed by one writer, and nothing outside the gate changes.
   *Cost:* about 900 lines of CLI plus tests. *Limit:* only two store kinds (`play`, `app-store`) are known. A third store
   is a code change, which is honest because each store's notes format differs.
2. **Folding release state into `esq state` and `esq branch check`.** Every status and landing would get the facts at no
   extra call. *Limit:* it widens two JSON contracts every project reads. "Byte-identical without a ledger" would then
   hold only by field omission, inside the two hottest readers. It loses to a separate verb that costs one subprocess, and
   only where the ledger exists (`[ -f docs/RELEASES.md ] && esq release status`).
3. **Structurally different: the batch as a written list** (each landing appends its commits to a "pending for next
   build" table). *Limit:* it is a second list that drifts from git. Rebases, `cut --at` and squashes would need repairs.
   It loses to computing `git log --no-merges <live>..<at> -- <bundled paths>` on demand
   (`D-the-batch-is-computed-from-the-live-commit`).

Codex's blind counter-plan is judged in the plan commit's `Adversary` block.

## Recommendation
Approach 1, as four phases: the ledger and its facts, then the cut's deterministic guards and the owed-check lifecycle,
then the user-invoked `/esq:release` skill with its expertise module, then the integrations into land, status, plan,
build and harvest.

Choices settled here:
- **Owner decisions (2026-12-05, answering the brief's open questions):** the ledger lives at `docs/RELEASES.md` only.
  A ledger kept elsewhere migrates once through `esq release import <path>`. `/esq:release cut` runs each declared
  `**Build:**` command once, after the owner confirms the push in-session. Notes stay in-repo at
  `docs/releases/<version>.md`. Republishing them anywhere else is a project skill's job.
- **Known stores:** `play` and `app-store`, each with its notes format and its locale code list held as constants in
  `releases.mjs` with an `As of` date. `init` refuses an unknown store id or a locale code that is not in that store's
  list, naming the store's own code when one matches the language (`fr` → `fr-CA`/`fr-FR`).
- **States and transitions (a closed set, refused when illegal):** a new version enters as `built` or `internal`.
  `built→internal|submitted|skipped`, `internal→submitted|skipped`, `submitted→in-review|approved|rejected|live`,
  `in-review→approved|rejected|live`, `rejected→submitted|skipped`, `approved→live`. Recording a version `live` turns the
  store's previous `live` row to `superseded`, dated, in the same write. Repeating the current state only fills a blank
  `Build`/`Commit` cell and refuses to change a filled one. That is how `cut` records `built` before the build number
  exists. `History` holds `state date` pairs, so day counts are computed, never typed.
- **Refusals in `record` (each exit 1, ledger byte-identical):**
  - `submitted`/`in-review` while another version of that store is `submitted` or `in-review`. Apple's "Waiting for
    Review" is `submitted`, so both count as a pending review.
  - A version already used on another store at a different commit.
  - A new version not greater than the store's highest, compared numerically by dotted segments. This applies only
    when a version is created. An older version already recorded keeps moving (1.2.13 can still go `live` after 1.2.15
    is built).
  - An illegal transition.
  - A `--commit` git cannot resolve. Commits are stored as 12-hex abbreviations, resolved at write time.
- **Batch:** one `git log --no-merges --format=%H%x09%ct%x09%s <live>..<at> -- <bundled paths>` per *distinct* live commit
  (at most one per store, so two calls for the two known stores). This deviates from the brief's "one git log". Two
  stores on different live commits need two ranges, and partitioning one log by ancestry would cost more calls. A live
  commit git cannot resolve (a shallow clone, a rewritten history) answers `batch: null` with the reason, never an empty
  batch. An answer over the 24 KB inline budget spills under `<git-dir>/esq/` like every other growing read. A store
  with no live version yet answers `live: null`, and its batch runs from the root. `--at <commit>` (default `HEAD`) is
  the cut's stop point.
- **Owed rows:** `S-<6 hex>` derived from the plan path and step text, so a re-landing's `owe` is a no-op answering the
  existing row. The tag is `(store)` (every ledger store) or `(store: play)` / `(store: play, app-store)`. `/esq:plan`
  writes `(store)` steps last in `## Rollout`, and build's carried lines land after the plan's own steps in
  `unit.rollout`. So the recorded resume `/esq:land <plan> --from <n+1>` reaches only what follows, normally nothing.
  **Correction (pre-mortem):** a `(store)` step is last within its plan, not within the unit. Later plans' steps and
  execution-log steps follow it, and land has already run them by the time the check is settled. So `owe` records
  `Resume` as `/esq:land <plan> --from <N+1>`, where N is the unit's last rollout step. Re-entry then replays nothing and
  reports the rollout complete. A `(user)` step the first pass stopped at keeps its own `--from k+1`, past every owed
  step. `settle` removes the row from the owed table and appends it to a `## Settled` table with the date and what was
  observed. Settled rows are never deleted.
- **A cut at an earlier commit builds that commit.** `cut --at <c>` with `<c>` ≠ `HEAD` commits the notes and the
  bump on a local branch `esq/release-<version>` cut from `<c>`. The same notes file and bump are then committed on the
  origin branch, so its ledger and version file stay current, and the skill switches back. A `**Build:**` command takes
  the ref through a `{ref}` placeholder. With `--at` ≠ `HEAD` and no `{ref}` in a store's command, that store's build is
  printed with the reason rather than run, because it would build the wrong tree.
- **Version bump:** `esq release bump <version>` writes the top-level `version` of the `**Version file:**`, which must be
  a JSON file (Capacitor, Expo and React Native shells keep it in `package.json`). Any other format is refused, naming
  the file, for the owner to bump by hand. Supporting `pubspec.yaml`/`build.gradle` waits for a project that needs it.
  `bump` refuses a version not greater than every store's highest, so one number serves every store of the cut
  (`D-one-version-per-cut-across-stores`).
- **Notes file format** (written by the model, parsed by `notes-check`, conformance scenario R-02). In
  `docs/releases/<version>.md`:
  - The Play section is `## Google Play`, then a `Paste into: Play Console › the release › Release notes` line, then one
    fenced `text` block holding every `<xx-YY>…</xx-YY>` block.
  - The App Store section is `## App Store`, then a `Paste into: App Store Connect › the version › each localization ›
    What's New` line, then one `### <App Store Connect name> (<code>)` heading and fenced `text` block per localization.
- **Notes guard** (format and references only, never wording):
  - Locales declared ↔ blocks present.
  - Store-native codes.
  - Play: at most 500 Unicode code points inside each tag, tags excluded, and every tag closed.
  - App Store: at most 4000 per localization.
  - No Markdown markers (`**`, a line starting `#`, `[…](…)`), and no HTML except Play's own language tags.
  - No `B-\d+`, no `D-[a-z0-9-]+`, no 7–40 hex token mixing digits and letters, and no path token (a `/`-joined token
    ending in `.<ext>`, or one starting with a declared bundled/hold path).
- **Gating:** every skill line is behind `docs/RELEASES.md` existing. The check is a shell test in the same call
  (`[ -f docs/RELEASES.md ] && esq release status …`), so a project without the ledger spends no esq subprocess.
  `/esq:land`'s post-merge call is `esq release status --merge <merge-commit>`. It adds `touched` (the bundled paths
  that merge's first-parent diff changed) and `touchedHold` (its hold paths), one extra `git diff --name-only`, and only
  with `--merge`.
- **Harvest's detection** reuses `esq expertise match --all --paths -` over `git ls-files`. The `store-releases` module's
  `stack` (npm: `@capacitor/core`, `expo`, `react-native`) or `matched` (`fastlane/`, `android/app/build.gradle`, `ios/`,
  `pubspec.yaml`) is the signal. No new detector. The brief's `flutter` **Stack:** entry is dropped: Stack spans are npm
  names, and Flutter is detected by `pubspec.yaml` under **Paths:**.
- **Outside practice (checked 2026-12-05, secondary sources; Phase 3 pins the official pages in the module):**
  - Play: 500 characters per language, one `<xx-YY>` block per language in one box
    ([posstree](https://deku.posstree.com/en/share/google-play/release-notes-character-limit/),
    [gpc](https://yasserstudio.github.io/gpc/guide/multilingual-release-notes)).
  - App Store: 4000 characters per localization's `whatsNew`
    ([Apple localizable properties](https://developer.apple.com/help/app-store-connect/reference/app-information/required-localizable-and-editable-properties),
    Mozilla's `update_release_notes.py` constant).
- **Reference stack:** it covers app layout (`shell/`) and is consistent with the `**Version file:**` default example. No
  departure.

## Phases

### Phase 1 — The ledger and what each store has
- **Goal:** `esq release init|import|record|status` write and read `docs/RELEASES.md`, and `esq validate` holds it, so the
  owner gets every store's state and batch as facts in one call.
- **Files touched:** `plugin/lib/releases.mjs` (new), `plugin/lib/cli.mjs` (dispatch, usage string, `validate` hook-in),
  `plugin/lib/intake.mjs` (`RELEASES.md` owned by esq, and `releases/` owned **only when `docs/RELEASES.md` exists**, so
  a project keeping its own `docs/releases/` without a ledger keeps byte-identical intake and `esq state` answers),
  `plugin/scripts/validate-stop.mjs` (`docs/RELEASES.md` joins the dirty pathspec that decides whether `validate` runs),
  `tests/cli/intake.test.mjs`, `tests/hooks/hooks.test.mjs`, `tests/cli/releases.test.mjs` (new), `tests/cli/fixtures/releases/legacy-ledger.md` (new: Appendix B's shape, genericized:
  no project name, plan names or UI labels from the source project).
- **Expertise:** `esq:capacitor-android`, `esq:store-review` (facts the ledger must not contradict: versionCode monotone,
  internal track first).
- **Tasks:**
  - Task 1.1: feat(cli): `docs/RELEASES.md` parser and atomic writer in `releases.mjs`
    - Config header bold fields: `Stores`, `Bundled paths`, `Hold while in review`, `Version file`, `Build` (one
      `store: command` per line), `Notes` (default `docs/releases/<version>.md`), `Locales` (`play: fr-CA (default),
      en-CA · app-store: fr-CA (primary), en-US`).
    - One `## <Store name>` table per store: `Version | Build | Commit | State | History`.
    - `## Owed on the next store build` table: `ID | Check | Stores | Plan | Step | Resume`, and `## Settled`.
    - The state constants and the transition table. Every write goes through `atomicWrite`. A missing file (and a missing `docs/`) is created through the same exclusive
      creation path `lessonsAdd` uses for `docs/LESSONS.md`, never by overwriting. Unknown store, locale or state
      are refused with the offending cell named.
  - Task 1.2: feat(cli): `esq release init <json|->` and `esq release import <path>`
    - `init` writes the header and the baseline rows. Each store's live version is recorded `live` with its commit and
      date. It refuses when the file exists.
    - `import` requires an initialized, empty ledger. It reads a legacy file's store tables by header (`Version`,
      `Build`/`versionCode`, `main`/`Commit`, `Built`, `State`) and maps each state cell's leading words through a fixed
      lexicon (`built`, `internal`, `submitted`, `in review`, `rejected`, `approved`, `live`, `live (superseded)`,
      `skipped`), with dates found in the cell going to History.
    - It reads the owed table's `Close with` (`/esq:land <plan> --from <n>` or `—`).
    - It refuses, naming the row, any cell the lexicon cannot place, and leaves the ledger byte-identical.
  - Task 1.3: feat(cli): `esq release record <store> <version> <state> [--build N] [--commit SHA] [--date YYYY-MM-DD]
    [--note text]` with every transition and refusal listed in the Recommendation.
  - Task 1.4: feat(cli): `esq release status [--at <commit>] [--merge <commit>]`
    - Per store: `live`, `inReview` (`{version, since, days}`), `held` (built/internal/approved versions above live),
      `batch` (`{count, empty, commits: [{sha, date, subject}]}`), `notesBase` (the live commit), `batchAge` (days since
      the oldest batch commit), `owed`.
    - Top level: `holds` (`{store, version, since, paths}` per pending review).
    - With `--merge`: `touched` and `touchedHold`.
    - No ledger → `{ledger: false}` with no git call.
    - Days come from `ESQ_TODAY` when set (test seam), else today.
    - The answer has no key named `offer`, `due`, `recommend*` or `next`.
  - Task 1.5: feat(cli): `esq validate` reads the ledger when present. Findings: parse errors, illegal state words, more
    than one pending review per store, an owed row whose plan file does not exist. Absent ledger → no read, same output
    as today.
- **Verification:**
  - `(auto)` `node --test tests/cli/releases.test.mjs` — the releases suite passes. It covers:
    - The fixture imported, then `status` answers each store's live, in-review with days, held, batch since the live
      commit with subjects, `notesBase` equal to the live commit (never the last build's), owed rows, `holds`, and
      `batchAge`.
    - `record app-store 1.2.15 submitted` refused while 1.2.13 is in review.
    - `record play 1.2.15 built --commit <other>` refused when app-store 1.2.15 sits at another commit.
    - A version not greater than the store's highest refused, and an illegal transition refused, each with the file
      byte-identical.
    - `live` supersedes the previous live.
    - An unmappable legacy state refused.
    - `status` without a ledger → `{ledger:false}`.
    - `validate`'s output on a repo without a ledger deep-equal to the same call with the release reader disabled.
    - No status key matching `/offer|due|recommend|next/i`.
    - An unresolvable live commit → `batch: null` with a reason.
    - 1.2.13 recorded `live` after 1.2.15 `built` is accepted.
  - `(auto)` `node --test tests/cli/intake.test.mjs` — with a ledger, `docs/RELEASES.md` and `docs/releases/` are not
    inventoried as imported specs. Without a ledger, an existing `docs/releases/*.md` is inventoried exactly as before.
  - `(auto)` `node --test tests/hooks/hooks.test.mjs` — a dirty `docs/RELEASES.md` triggers the stop validation,
    and the early exits stay unchanged.

### Phase 2 — The cut's guards and checks owed on the next build
- **Goal:** the deterministic half of a cut (notes guard, version bump) and the owed-check lifecycle exist, so a `(store)`
  device check waits in the ledger instead of a memory note.
- **Files touched:** `plugin/lib/releases.mjs`, `plugin/lib/cli.mjs` (`validateManual`'s carried-line rule, dispatch,
  usage), `tests/cli/releases.test.mjs`, `tests/cli/resolve-block.test.mjs`, `tests/cli/fixtures/releases/` (notes
  fixtures).
- **Tasks:**
  - Task 2.1: feat(cli): `esq release notes-check <file>` with every refusal in the Recommendation, each naming store and
    locale. It exits 0 with `{ok: true, stores: {<store>: {<locale>: chars}}}` on a clean file.
  - Task 2.2: feat(cli): `esq release bump <version>`. It writes the JSON Version file's `version` and refuses a non-JSON
    file, a version not greater than every store's highest, or a version already recorded at another commit.
  - Task 2.3: feat(cli): `esq release owe <plan> <n>` and `esq release settle <S-id> --observed "<text>"`.
    - `owe` collects the unit's rollout through the same function `esq branch check` uses for `unit.rollout`
      (extracted, not copied: evidence (a), one numbering two readers must share).
    - It refuses a step `n` that is not `(store…)`-tagged.
    - It writes the row with the stores the tag names (default every ledger store), and `Resume` =
      `/esq:land <plan> --from <N+1>` (N = the unit's last rollout step).
    - A repeat returns the existing `S-id` with `created: false`.
    - `settle` moves the row to `## Settled` with the date and the observation. An unknown id is refused.
  - Task 2.4: feat(cli): `esq plan resolve-block`'s `carried` accepts `(store) ` and `(store: <stores>) ` beside
    `(user) `. Its refusal message names all three.
- **Verification:**
  - `(auto)` `node --test tests/cli/releases.test.mjs` — the suite passes, adding:
    - `notes-check` refuses each of the six Done-looks-like cases, naming store and locale.
    - 500 code points pass and 501 fail, with emoji counted as one.
    - A clean two-store, five-locale file passes.
    - `bump` writes `shell/package.json`'s version once and refuses `pubspec.yaml`.
    - `owe` on a unit whose `## Rollout` ends with a `(store)` step writes `S-<id>` with resume `--from <N+1>`, and a
      second call is a no-op.
    - Ordering: a `(store)` step in plan A, followed by an execution-log step and by plan B's rollout. The resume lies
      past all of them, and two owed checks settled out of order each leave the other's row intact.
    - `owe` answers the same `n` and resume after the unit is merged and its branch deleted, run in a linked destination
      worktree (plans read from the destination), and its row is written there.
    - The cut's deterministic sequence, at `HEAD` and at an earlier commit:
      - `status --at <c>` excludes later commits.
      - `notes-check` passes the fixture notes.
      - `bump` changes the version file once.
      - `record <each store> <v> built --commit <cut>` fills both stores at one commit.
      - After `record … live`, the next `status` batch starts at the cut commit and holds the later commits.
      - No CLI verb dispatches a build (the skill alone runs `**Build:**`, after the push confirmation).
    - `settle` moves the row.
    - `owe` on a `(user)` step is refused.
  - `(auto)` `node --test tests/cli/resolve-block.test.mjs` — a `(store)` carried line is accepted into the entry's
    `**Rollout:**`, and a bare carried line is still refused.

### Phase 3 — `/esq:release`, its expertise module and the README
- **Goal:** the owner reads release status, records what a store console said, and cuts a build with correct per-store,
  per-locale notes, all from one user-invoked command.
- **Files touched:** `plugin/skills/release/SKILL.md` (new), `plugin/expertise/store-releases.md` (new),
  `plugin/expertise/store-review.md` and `plugin/expertise/capacitor-android.md` (one cross-reference line each, only
  where a fact moves or is cited), `README.md` (Commands row, Expertise entry, Deterministic CLI verbs, `docs/` ledger
  list), `docs/CONFORMANCE.md` (scenarios R-01 ledger and R-02 notes file), `scripts/check-conformance.sh` (R-02 clauses
  on the release skill's notes template).
- **Expertise:** `esq:store-review`, `esq:capacitor-android`, `esq:capacitor-ios`, `esq:i18n-fr-en` (regional wording,
  « courriel »).
- **Tasks:**
  - Task 3.1: feat(release): the `/esq:release` skill. Frontmatter: `name: release`, `disable-model-invocation: true`,
    `model: opus`, `effort: medium`, `allowed-tools: Bash(esq *)`. It announces its bound and resolves the CLI.
    - Bare `/esq:release` is read-only: one `esq release status`, one fact line per store and the batch subjects. It
      names the store actions pending on the owner: a version `approved` and not live, and an owed check whose stores
      have a build at or above the owing plan's merge. It never says "cut".
    - `/esq:release <store> <event>` maps the owner's words ("submitted", "approved", "rejected 5.6", "released") to
      one `esq release record` call, then makes one `release: <store> <version> <state>` commit.
    - `/esq:release cut [<version>] [--at <commit>] [--stores …]`:
      1. `status --at`.
      2. Notes written per store × declared locale from each store's own batch, in the template the R-02 scenario pins.
         Notes use the UI's own labels per locale, read from the app's locale files, and carry no internal ids.
      3. `notes-check`, re-written until clean.
      4. `bump`, then a `release: cut <version>` commit, then `record <store> <version> built --commit <cut commit>`,
         then a `release: record <version> built` commit.
      5. The push handed to the owner. esq never pushes, and spells no push.
      6. On the owner's in-session push confirmation, each store's `**Build:**` command runs once, collected under the
         collect-once rule. Each build number is recorded by filling the blank cell, with one bookkeeping commit.
      7. The artifacts are reported. Submissions stay the owner's.
    - `init`/`import` routes for a project with no ledger, invoked only by the owner.
    - The skill names that cut size, timing and content are the owner's, and holds no minimum, maximum or "worth it"
      refusal.
  - Task 3.2: docs(expertise): `plugin/expertise/store-releases.md`, from Appendix A.
    - Description ≤ 460 chars, `**As of:** 2026-12-05`, `**Paths:**` `docs/RELEASES.md`, `docs/releases/`, `fastlane/`,
      `android/app/build.gradle`, `ios/`, `pubspec.yaml`, `**Stack:**` `@capacitor/core`, `expo`, `react-native`.
    - Each store fact is verified against the official Play Console Help and App Store Connect Help pages and cited with
      its date (fetched in this phase, at most 3 searches per fact).
    - A fact already held by `capacitor-android` (versionCode monotone) or `store-review` (internal track first, promote
      the same release) is cited there, not restated.
  - Task 3.3: docs: README rows for `/esq:release`, the `store-releases` module and the `esq release` verbs, plus R-01 and
    R-02 in `docs/CONFORMANCE.md` with their `check-conformance.sh` clauses, in the same commit as Task 3.1's behaviour
    when the audit requires it. Otherwise this is its own commit, before the phase ends.
- **Verification:**
  - `(auto)` `scripts/check-plugin.sh plugin` — the new skill's frontmatter and the module's format pass, and `release`
    carries `disable-model-invocation: true`.
  - `(auto)` `scripts/check-structure.sh plugin/skills README.md` — `/esq:release` and `esq:store-releases` are in the
    README, and every reference resolves.
  - `(auto)` `scripts/check-conformance.sh plugin/skills` — R-02's clauses hold on the release skill.
  - `(auto)` `scripts/check-nopush.sh plugin` — nothing in the plugin runs or spells a push.

### Phase 4 — Integration where a ledger exists, and the final audit
- **Goal:** landings, status, plans, builds and harvest use the ledger in a store project and stay byte-identical without
  one.
- **Files touched:** `plugin/skills/land/SKILL.md`, `plugin/skills/status/SKILL.md`, `plugin/skills/plan/SKILL.md`,
  `plugin/skills/build/references/manual-verification.md`, `plugin/skills/harvest/SKILL.md`, `README.md` (each changed
  command's row and paragraphs).
- **Tasks:**
  - Task 4.1: feat(land): `/esq:land` uses the ledger.
    - Every post-merge release call (the existence test, `status`, `owe` and its bookkeeping commit) runs in the merge's
      `site.path`, the destination checkout, which may be a linked worktree. On a `--from` re-entry it runs in the
      destination the branch verdict names. So the owed row is committed where the unit landed.
    - After `✔ landed`, it chains `[ -f docs/RELEASES.md ] && esq release status --merge <commit>` once. When `touched`
      is non-empty, it prints one zone-3 line: `○ store batch — N since <Store> <live> · … (reaches the apps with the
      next build)`. When the unit fixes something live, the line may add the fact `live in <Store> <version>`.
    - In the rollout, a `(store…)` step calls `esq release owe <plan> <n>`, reports `○ owed on the next store build —
      S-<id>`, continues, and is never NEEDS YOU.
    - A push ask, while `holds` is non-empty and `touchedHold` is non-empty, carries
      `⚠ <store> <version> in review since <date> — this push restarts <paths>`.
    - Land's authorized-writes list and its announced bound gain one `release: owe <S-ids>` bookkeeping commit per
      rollout pass that owed something.
    - One explicit rule: land never offers, proposes, recommends or schedules a store build, and never puts one in
      `→ Next` or NEEDS YOU.
  - Task 4.2: feat(status): `/esq:status` adds `[ -f docs/RELEASES.md ] && esq release status` to its first batch and
    prints one fact line per store (`live · in review Nd · batch N, oldest Nd · owed K`), with no verdict and never as
    `→ Next`.
  - Task 4.3: feat(plan,build): with a ledger, `/esq:plan`'s Rollout guidance writes device-native checks of bundled code
    as `(store)` steps, last, and says the change reaches app users with the next store release.
    `manual-verification.md` carries such a step as `(store) …` instead of `(user) …`.
  - Task 4.4: feat(harvest): stack detection offers `esq release init`.
    - Archaeology pipes `git ls-files` into `esq expertise match --all --paths -`. A `store-releases` hit (`stack` or
      `matched`) with no `docs/RELEASES.md` adds one item to its existing question round: whether to initialize the
      ledger, each store's live version and commit, and each store's listing locales.
    - A yes runs `esq release init`, committed with harvest's own output.
    - No hit → nothing asked.
  - Task 4.5: docs(readme): the land, status, plan, build and harvest rows and paragraphs re-read and updated where their
    behaviour changed (each in its task's commit when it changes that command's row; this task catches paragraphs).
- **Verification:**
  - `(auto)` `./scripts/audit.sh` — PASS, including the product suites (CLI, hooks, audit), structure, package, no-push and
    conformance checks over every changed skill.

## Risks
- **Pre-mortem: the owner never runs `/esq:release` because the ledger starts empty or wrong.** The migration from the
  existing ledger is the first touch. Task 1.2's `import` refuses rather than guesses, which can stall on free-form
  state cells. The answer: the refusal names the row, the lexicon covers every state shape in the brief's Appendix B,
  and the fixture is that shape.
- **"Land proposes nothing" is proved by skill text and review, not by a runtime transcript.** The suites prove `status`
  has no verdict field, but a model run of `/esq:land` printing an unprompted nudge would only show in a journey capture
  (`--lab`, paid). It is left unproved by machine and named here, and `/esq:review` reads land's diff for it.
- **The owner's build command may upload to Play's internal track.** That reaches internal testers, the owner
  included, but no public user. The owner authorized dispatch (2026-12-05). The skill reports what the command did
  without judging it.
- **Locale code lists age.** They are constants with an `As of` date in `releases.mjs` and the module. A store adding a
  code makes `init` refuse a valid locale until updated, and the refusal names the list's date.
- **Projections go stale:** `CLAUDE.md` and `docs/ARCHITECTURE.md` say "twenty-three skills". They are `/esq:arch`'s, so
  this plan does not edit them, and landing reports the advisory.
- `stale: 1` from `esq lessons match` on the candidate paths: one stale lesson, skipped by match, none bearing.

## Open questions
None. The brief's three were answered by the owner on 2026-12-05 (see Recommendation).

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-05

**Plan committed at:** 4485de0

**Commits:** 5735198, dfda65b, 38d2134, b560bca, 49cd72c

**Verified:** 49cd72c9bdfc4b2ef24b01d27d97b3473ed39b33
- `node --test tests/cli/releases.test.mjs`
- `node --test tests/cli/intake.test.mjs`
- `node --test tests/hooks/hooks.test.mjs`

**What got built:** plugin/lib/releases.mjs owns docs/RELEASES.md (parse, render, exclusive create, atomic write, the closed state machine), and `esq release init|import|record|status` read and write it; `esq validate` and the Stop hook hold it when present, and intake counts it and docs/releases/ as esq's only when it is in esq's format.

**Verification:**
- (auto) node --test tests/cli/releases.test.mjs — 12 pass: fixture import, status per store (live, in review 4 days, held, batch from each store's own live commit with merges and non-bundled paths excluded, notesBase = live commit, owed, holds, batchAge), the pending-review and cross-store refusals, the version and transition refusals byte-identical, live supersedes, 1.2.13 live after 1.2.15 built, unmappable legacy state refused, {ledger:false}, validate deep-equal with the reader disabled, no offer/due/recommend/next key, unresolvable live commit → batch null with a reason
- (auto) node --test tests/cli/intake.test.mjs — 14 pass: an esq ledger and docs/releases/ are not inventoried; without it docs/releases/*.md is inventoried as before and `ledgers` keeps its keys
- (auto) node --test tests/hooks/hooks.test.mjs — 45 pass: a dirty docs/RELEASES.md blocks once on its finding, a committed one does not, the early exits unchanged
- (extra, blast radius: cli.mjs is imported by every suite) node --test tests/cli/*.test.mjs tests/hooks/*.test.mjs tests/audit/*.test.mjs — 546 pass, 17 s
- Mutation check, once per new guard: the RELEASES.md pathspec, the pending-review refusal, notesBase = live commit and the docs/releases/ skip each reverted → its test red; sources restored and compared byte-for-byte

**Decided for you:**
- architecture: `import` keeps history as it happened, a version split across two commits on two stores included; the one-commit rule refuses only new writes (`record`, `init`) — the real ledger carries the 1.2.14 split this feature exists to prevent, and refusing it would block the migration — undo: call crossStoreConflict in releaseImport in plugin/lib/releases.mjs
- architecture: docs/RELEASES.md is esq's by format (a `**Stores:**` line and the `## Owed on the next store build` heading), never by name, and is kept out of intake's FORMAT_OWNED so every project's `ledgers` answer keeps its keys; the hook's peek counts an existing RELEASES.md as esq's unread (silence over a false nudge) — undo: releasesLedger and the peek branch in plugin/lib/intake.mjs

**Surprises / decisions made during execution:** - The five tasks were implemented and verified together, then committed one per task from staged slices of the finished files; the last stage is byte-identical to what was tested.
- The legacy lexicon splits a state cell on commas outside parentheses and the last mapped segment wins: `internal, skipped` is skipped, `skipped (crashed at launch, internal only)` stays skipped, `live 2026-11-21 (superseded)` is superseded. An imported row's History is `built <Built>` plus the final state at the cell's last date.
- `validate(root, { releases })` gained an options argument as the plan's test seam; the CLI never passes it.
- `**Build:**` is a `- <store>: <command>` list under the field, since a command may contain the ` · ` the Locales line uses.
- A status answer past 24 KB spills to `<git-dir>/esq/release-status.json` and names it `spilled`, because `file` is already the ledger path.
- A smoke call of `esq release init` from this repository's root created an untracked docs/RELEASES.md here; it was removed at once, before any commit.

**Backlog candidates:** None.

**For Phase 2:** 1. releases.mjs exports owedId(plan, text) (S-<6 hex>), the SETTLED_COLUMNS table `ID | Check | Stores | Plan | Step | Settled | Observed`, STORE_LOCALES with LOCALES_AS_OF, compareVersions, resolveCommit and writeLedger; owe/settle/bump/notes-check extend it, and the `release` dispatch block in cli.mjs takes one more branch each.
2. The rollout collection `owe` must share is planRollout/unitForPlan in cli.mjs; App Store Connect localization display names (for the notes headings) are not in releases.mjs yet.
3. The owed table stores Plan and Resume backticked and Step as the 1-based rollout step the check sits at (a legacy `--from n` imports as Step n-1); keep that numbering when `owe` writes `--from <N+1>`.

### Phase 1 — reverified 2026-12-06

**Reverified by:** store-releases-fixes item 1

**Verified:** cd01a2895cba930d5bddecc9040382a140c27368
- `node --test tests/cli/releases.test.mjs`

### Phase 2 — completed 2026-12-05

**Plan committed at:** b2f8b0b

**Commits:** a3628d3, 1c3dd6a, f6a02a5, 23e313a

**Verified:** 23e313a1c2e2a2f7a25ef21a99c97e524c7867dd
- `node --test tests/cli/releases.test.mjs`
- `node --test tests/cli/resolve-block.test.mjs`

**What got built:** `esq release notes-check` guards a cut's notes file (locales, store-native codes, 500/4000 code points, no Markdown, HTML or internal references), `esq release bump` writes the JSON Version file's version once, `esq release owe|settle` keep the checks owed on the next store build, and `esq plan resolve-block` carries a `(store)` line beside `(user)`.

**Verification:**
- (auto) node --test tests/cli/releases.test.mjs — 20 pass (8 new): a clean two-store, five-locale notes file passes with its counts; notes-check refuses the six Done-looks-like cases (missing <en-CA>, 501 characters, <fr>, missing App Store en-US, **bold**, B-767) plus HTML, a commit-like token and a path, each naming store and locale; 500 code points pass and 501 fail with an emoji counted as one; bump writes shell/package.json once, answers unchanged on a repeat, refuses pubspec.yaml, a lower version and one recorded at another commit; owe writes S-<id> with resume --from 7 past plan A's own step, its log step and plan B's steps, a repeat is a no-op, a (user) step, an untagged step and a step past the end are refused byte-identically; two checks settled out of order each leave the other's row; owe after the merge from a linked destination worktree with the branch deleted answers the same step and resume and writes there only; the cut sequence at HEAD and at an earlier commit (status --at excludes later commits, notes pass, the version moves once, both stores record one commit, the next batch starts at the cut), with no BUILT-* marker from the declared build commands
- (auto) node --test tests/cli/resolve-block.test.mjs — 25 pass: a (store: play, app-store) carried line lands in the entry's **Rollout:** and in unit.rollout, and a bare carried line is still refused naming all three tags
- (extra, blast radius: shippingUnit in cli.mjs now reads unitRollout and serves every branch-check caller) node --test tests/cli/*.test.mjs tests/hooks/*.test.mjs tests/audit/*.test.mjs — 555 pass, 31 s
- Mutation check, once per new guard: Play's limit, code-point counting, the resume past the unit's last step, bump's highest-version refusal, owe's tag refusal, the B-NNN guard, owe's repeat no-op, settle's removal and the (store) carried rule each broken → its test red; sources restored and compared byte-for-byte. Running owe from `root` instead of the toplevel did not red: every test runs from the toplevel

**Decided for you:**
- architecture: an owed check's S-id hashes the plan that wrote the step, not the plan `owe` was handed, so a re-landing through any plan of the unit answers the same row — undo: owedId(plan, tag.check) in releaseOwe in plugin/lib/releases.mjs
- product: a re-landing that meets a settled check answers the settled row and owes nothing again — a settled check stays settled — undo: drop the `settled` lookup in releaseOwe in plugin/lib/releases.mjs
- product: Play's 500 and the App Store's 4000 are counted on each block trimmed of its own leading and trailing whitespace, so the line breaks around a language tag never count — undo: `[...body.trim()]` in notesCheck in plugin/lib/releases.mjs

**Surprises / decisions made during execution:** - The four tasks were implemented and tested together, then committed one per task from slices of the finished files built by script; each slice passed the suites before its commit, and the last one is byte-identical to the tested tree.
- `owe` reports `owed: false, created: false` with the settled date for a check already settled, rather than refusing.
- `bump` re-run at the commit a version is already recorded at answers `unchanged` instead of refusing, so a resumed cut does not stop on its own bump.
- Inside a Play language block, any other tag is left to the HTML guard, so `<b>` is refused once, as HTML.
- The resolved entry's history line names the carried tag (`→ rollout (store: play): …`); a `(user)` line reads exactly as before.
- App Store Connect localization display names are still not in releases.mjs: notes-check reads only the code in `### <name> (<code>)`.

**Backlog candidates:** None.

**For Phase 3:** 1. The notes format notes-check parses is pinned by tests/cli/fixtures/releases/notes-clean.md (`## Google Play` + one ```text fence of <xx-YY> blocks; `## App Store` + one `### <name> (<code>)` heading and fence per localization); the skill template and R-02 should copy that shape.
2. Verbs: `notes-check <file>` → {ok, stores:{store:{locale:chars}}} or {refuse, reason, problems:[{store, locale, problem}]}; `bump <v>` → {bumped, file, version, previous} | {unchanged}; `owe <plan> <n>` → {owed, created, id, stores, step, resume}; `settle <S-id> --observed <text> [--date]` → {settled, id, date, resume}. Every refusal exits 1.
3. No CLI verb runs a **Build:** command; the skill alone dispatches it after the push confirmation, substituting {ref}.

### Phase 3 — completed 2026-12-05

**Plan committed at:** cab1de7

**Commits:** e78f539, 5a329b6, a05a98a

**Verified:** a05a98ab00729d80ed36b34e9c91b97a96dff1a6
- `scripts/check-plugin.sh plugin`
- `scripts/check-structure.sh plugin/skills README.md`
- `scripts/check-conformance.sh plugin/skills`
- `scripts/check-nopush.sh plugin`

**What got built:** The user-invoked `/esq:release` skill (read-only status with the owner's pending store actions, record from a console event, cut on ask with per-store per-locale notes, bump, two commits, the push handed over and each store's build run once after it, init/import), the dated `esq:store-releases` expertise module with its store facts checked against the official Play Console and App Store Connect help, the README rows and paragraphs, and conformance scenarios R-01 and R-02 with R-02's three clauses on the release skill.

**Verification:**
- (auto) scripts/check-plugin.sh plugin — exit 0: 24 skills and 23 expertise modules validate; release carries disable-model-invocation: true (line 5); the module's description is within 460 characters
- (auto) scripts/check-structure.sh plugin/skills README.md — exit 0: 24 commands and 23 expertise modules with README coverage, /esq:release in Commands and esq:store-releases in Expertise, every reference resolves
- (auto) scripts/check-conformance.sh plugin/skills — exit 0: 7 scenarios, 16 clauses; mutation check once: renaming `## Google Play` and the `### <App Store Connect name> (<code>)` heading in the skill reds two R-02 clauses, source restored from git
- (auto) scripts/check-nopush.sh plugin — exit 0: 86 files read, nothing runs or spells a push
- (task test, blast radius: the new module's `ios/` path joins the iOS module's matches) node --test tests/cli/expertise.test.mjs tests/hooks/session-expertise.test.mjs — 16 pass after one repair; node --test tests/cli/esq.test.mjs — 92 pass

**Decided for you:**
- product: a cut with no version named takes the highest version recorded on any store with its last segment plus one — the owner's usual patch step, and bump refuses anything lower anyway — undo: the Defaults sentence of § Cut in plugin/skills/release/SKILL.md
- architecture: a **Build:** command's {ref} is replaced by the cut's branch name (esq/release-<version> with --at, else the current branch), not a commit hash, since CI dispatchers such as `gh workflow run --ref` take a branch — undo: step 7 of § Cut in plugin/skills/release/SKILL.md
- product: an owed check is named as the owner's to close only when one of its stores has a held or live build whose commit contains the owing plan's `merge: <branch> into` commit — undo: the second bullet of § Status in plugin/skills/release/SKILL.md

**Surprises / decisions made during execution:** - Repair 1/3 (task 3.2): tests/cli/expertise.test.mjs pinned `ios/` to esq:capacitor-ios alone; the planned **Paths:** `ios/` of store-releases now matches too, so the assertion lists both. Fixed in the task's own commit.
- Store facts, fetched 2026-12-05 from the official help: Play 500 Unicode characters per language with tags on their own lines; App Store 4000 per localization, localizable, unavailable on a first version; one app version submission under review per platform; Pending Developer Release vs Ready for Distribution; Play managed publishing holds approved changes. The brief's "Play silently replaces a release in review" is not what Play's help says: it refuses a new release while one is outstanding and a release in review must be removed first; the module states the verified form.
- What Play shows for a listing language with no release-notes block is not stated in Play's help (three lookups): the module says so and keeps the rule to write every block.
- With `--at`, bump on the release branch reads the ledger as of that commit; a commit older than the ledger is refused there, and the skill stops back on the origin branch.
- Task 3.1 carried the README Commands row and Task 3.2 the Expertise row, since check-structure requires each beside its file.

**Backlog candidates:** None.

**For Phase 4:** 1. `/esq:release` is the only command that cuts; Phase 4's land, status, plan and harvest lines must stay facts and point at it only by name where they already would (land never names a cut).
2. The R-02 template lives in plugin/skills/release/SKILL.md § Cut step 3; R-01 has no clause (CLI-written). The README CLI row now lists every `esq release` verb, so Phase 4 only touches the land, status, plan, build and harvest rows.
3. The expertise module's `ios/` and `android/app/build.gradle` paths mean any phase touching those files now loads esq:store-releases too; harvest's detection (Task 4.4) reads it through `esq expertise match --all --paths -`.

### Phase 4 — completed 2026-12-05

**Plan committed at:** 277bd10

**Commits:** e122f7d, df1fa62, 9cb0095, fcf5b5f

**Verified:** fcf5b5f38ff8ec42d8a9013882339d4b0d4abcdb
- `./scripts/audit.sh`

**What got built:** Where docs/RELEASES.md exists, /esq:land prints the one store-batch fact line after a merge, owes each (store) rollout step to the next store build with one `release: owe` commit, warns on a push that restarts a pending review, and never proposes a build; /esq:status prints one fact line per store; /esq:plan and build's manual-verification write device checks of bundled code as (store) steps; /esq:harvest offers `esq release init` in its existing question round on an app-store stack. The README rows and paragraphs follow each change.

**Verification:**
- (auto) ./scripts/audit.sh — exit 0 in 30 s: structure, package (24 skills, 23 modules), no-push (86 files), conformance (7 scenarios, 16 clauses), version, bounded runner and the product suites all clean
- (task checks) scripts/check-structure.sh plugin/skills README.md after each task, check-plugin.sh after 4.2, check-nopush.sh after 4.1 — all exit 0

**Decided for you:**
- architecture: a (store) rollout step in a project with no docs/RELEASES.md is the user's, like (user) — it can only appear there by a hand-written plan, and asking beats dropping it — undo: the sentence opening `A step tagged (store)` in § Rollout of plugin/skills/land/SKILL.md
- design: /esq:status's store line drops each clause whose fact is null or zero (`live none` when nothing is live) — one short line per store on a one-screen snapshot — undo: § 5b of plugin/skills/status/SKILL.md
- product: the batch line and the review warning are computed only after a merge this run made (status --merge); a `--from` re-entry owes (store) steps but prints no batch line — the batch fact belongs to the merge that added it — undo: the first bullet of § Store releases in plugin/skills/land/SKILL.md

**Surprises / decisions made during execution:** - Task 4.4 also edits plugin/skills/release/SKILL.md (not in the phase's Files touched): its § Set up the ledger said no other command creates the ledger, which harvest's yes now does; one sentence names harvest's route. Committed with the task (fcf5b5f).
- Task 4.5 staged nothing: each changed command's README row and paragraph was updated in its own task's commit (land's rollout paragraph, the manual-checks paragraph for plan/build, the status and harvest rows); the 'New to a codebase' paragraph is unaffected.
- No backlog row carries `Planned by` this plan; nothing to close.
- Risk left as planned: that land proposes no build is held by skill text, not a runtime transcript; /esq:review reads land's diff for it.

**Backlog candidates:** None.

**For Phase 5:** Last phase: the unit is ready for /esq:review. CLAUDE.md and docs/ARCHITECTURE.md still say twenty-three skills (now twenty-four); they are /esq:arch's and landing reports the advisory.
