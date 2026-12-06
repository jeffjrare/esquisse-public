# Brief: store releases — what each app store has, and when to ship the next build

### Why (the value)

A project that wraps a web app in native shells (Capacitor, Expo/React Native, Flutter, fastlane-driven native) has
**three deploy targets with three clocks**: the web deploy follows every push, but the Play and App Store apps follow
store builds, which go through internal tracks, review queues, rejections and manual releases. In a real project
(Tamialog, an esq-run Capacitor app) this state lived in chat and in assistant memory notes. Over two weeks that caused:

- a version built twice under the same number for two different commits (Android 1.2.14 ≠ iOS 1.2.14);
- release notes cut from the last *build* instead of the last version that *reached the store*, which silently dropped
  two builds' worth of changes (1.2.11 and 1.2.12 were built and never submitted);
- a submission nearly stacked on a version still in Apple review (1.2.13 rejected under 5.6, resubmitted, while 1.2.14
  waited);
- device-native checks owed "on the next store build" kept as five separate memory notes, each with a hand-written
  `/esq:land <plan> --from <n>` resume line, and no single place that listed them;
- the opposite failure once the state was written down: proposing a store build after every pushed fix. The owner's
  verdict: « on ne devrait pas nécessairement déployer chaque fois qu'on a un changement ». Members update rarely, every
  review costs the owner a session on his phone, and a stream of versions stacks submissions.

**Outcome wanted:** in any esq project that ships to an app store, esq always knows, and can say in one line, what each
store has live, in review and built-but-held, what has been pushed since the live version (the batch), which device checks
wait on the next build. It cuts a build **only when the owner asks**, with the correct version and correct notes for each
store and each listing language, and it **never** proposes, recommends or schedules one: what goes in a batch and when it
ships is the owner's call, every time (his words: « il faut que j'aie totale liberté de bundler comme je veux, faut pas
que land décide pour moi que c'est le temps de déployer »).

This is a capability *when applicable*: a project with no `docs/RELEASES.md` sees nothing new, pays nothing, and is never
asked about it outside `/esq:harvest`'s stack detection.

### What to build (my recommended shape — the plan may improve it, and records why)

**1. A ledger, `docs/RELEASES.md`, written by the CLI only (`esq release …`), parsed format, CONFORMANCE scenario.**
One writer, like `LESSONS.md` and `BACKLOG.md`. Contents:

- A **config header** in parsed bold-field lines:
  - `**Stores:**` (`play`, `app-store`; the set is extensible)
  - `**Bundled paths:**` (what ships inside the app binary, e.g. `frontend/`, `shell/`)
  - `**Hold while in review:**` (paths whose deploy must wait while a store review is pending, e.g. `backend/`, because an
    API restart drops a reviewer's tap)
  - `**Version file:**` (e.g. `shell/package.json`)
  - `**Build:**` per store (the project's command, e.g. `gh workflow run android-release.yml --ref main`)
  - `**Notes:**` (where release notes live; default `docs/releases/<version>.md`)
  - `**Locales:**` per store, the listing languages that need a notes block, the default one marked, e.g.
    `play: fr-CA (default), en-CA, en-US · app-store: fr-CA (primary), en-US`. These are **store locale codes**
    (language + region), not the countries the app is sold in; see « Notes, per store and per locale » below.
  - No cadence, threshold or "due" setting: there is nothing for esq to decide about timing.
- **One table per store:** `Version | Build | Commit | State | History`.
  - States form a closed set with legal transitions: `built → internal → submitted → in-review → rejected | approved →
    live`, plus `skipped` and `superseded`.
  - `History` holds dated transitions, so "how long in review" is computed, never typed.
- **`## Owed on the next store build`:** one row per device-native check, each `S-<id>` with its store(s), the plan and
  rollout step it came from, and the exact resume command (`/esq:land <plan> --from <n+1>`) the CLI derived.

**The batch is computed, never written.** It is `git log --no-merges <live commit>..HEAD -- <bundled paths>` per store, so
there is no second list to drift. Only the *member-facing wording* is judgment, and it is written once, into the notes, when
a version is cut.

**Notes, per store and per locale — the facts the format encodes** (verify each against the stores' current docs and
cite them in the expertise module, with its `As of` date):

- **Google Play:** one « Release notes » box per release, all languages in it, each wrapped in its Play language tag:
  `<fr-CA>…</fr-CA>`, `<en-CA>…</en-CA>`, `<en-US>…</en-US>`. Limit 500 characters **per language**. Plain text. A
  language of the listing with no block shows the **default language's** notes, so an English user would read French:
  every listing language gets its block.
- **App Store Connect:** one « What's New in This Version » field **per localization** of the version (French (Canada),
  English (U.S.)…), filled separately, no tags. Limit 4000 characters each. Plain text. The first version of an app has
  no « What's New ».
- **Locale ≠ country.** `fr-CA`, `en-CA`, `en-US` are languages with a regional variant, chosen by the member's device
  language; the storefronts the app is sold in are a separate setting. The two stores' locale lists differ per project
  (Tamialog: Play fr-CA, en-CA, en-US; App Store fr-CA, en-US), hence `**Locales:**` per store.
- **Regional variants are written, not copied blindly.** Each block uses the words its locale reads (fr-CA « courriel »,
  never « e-mail »), and quotes the app's own labels exactly as the app shows them in that language. When the app has a
  single English (Tamialog shows `en-CA` formats such as « 2:20 p.m. » to every English user), the en-CA and en-US blocks
  may be identical; they are still both written.
- **Each store's notes cover its own range** (everything since *its* live version), so the two stores' notes for one
  version differ when their live versions differ.

The notes file `docs/releases/<version>.md` has one section per store, each ready to paste as is: for Play, one fenced
block holding every tagged language; for the App Store, one fenced block per localization, headed with its App Store
Connect name. The section names where it is pasted (Play Console › the release › Release notes; App Store Connect › the
version › each localization › What's New).

**2. `esq release` CLI (deterministic facts, JSON out, refusals never repairs):**

- `esq release status` → per store:
  - live, in-review (with days), held builds
  - `batch`: commits since live, with subjects, and an `empty` flag
  - `notesBase`: the live commit, never the last build's
  - `owed`
  - `holds`: whether an in-review store makes `Hold while in review` paths unsafe to push
  - `batchAge`: days since the oldest commit in the batch, as a plain fact.
  There is **no** `offer`, `due` or `recommended` field, and no skill derives one from these facts: they are what the owner
  reads to decide, never a verdict.
- `esq release record <store> <version> <state> [--build N] [--commit SHA] [--date]` validates the transition and
  **refuses** `submitted`/`in-review` while that store already has a version `in-review` (Apple refuses it, Play silently
  replaces it). It refuses a version number already used for a different commit on another store, and a version that is
  not greater than the store's highest.
- `esq release owe <plan> <rollout-step-index>` / `esq release settle <S-id> --observed "<what was seen>"`.
- `esq release notes-check <file>` is a parsed-format guard, never a prose police. It refuses, naming the store and
  locale:
  - a missing block for any locale `**Locales:**` declares for that store, or a block for a locale it does not declare;
  - a locale code that is not the store's own code for it (`fr` or `fr_CA` where Play expects `fr-CA`);
  - Play: more than **500 characters** inside one `<xx-YY>…</xx-YY>` block (Unicode characters, tags not counted), or a
    tag that is not closed;
  - App Store: more than **4000 characters** in one localization's « What's New »;
  - markup either store shows raw: Markdown (`**`, `#`, links), HTML other than Play's language tags;
  - internal references a member cannot read: `B-NNN`, `D-…`, commit hashes, file paths.
- `esq validate` learns the ledger: parse, legal states, at most one `in-review` per store, owed rows whose plan resolves.

**3. A rollout tag, `(store)`, beside `(user)`.** A plan's `## Rollout` (or a build entry's carried manual step) tags a
check that can only be observed on a **store-signed install of a future build** as `(store)`.
- At landing, `/esq:land` does **not** stop on it as NEEDS YOU: it calls `esq release owe`, reports
  `○ owed on the next store build — S-<id>`, and continues to the next step.
- When the user later confirms it on the build, `esq release settle` plus the recorded `/esq:land … --from` closes the
  plan's rollout.

This replaces the "check pending" memory notes. `/esq:build`'s `--confirm manual … carried` accepts a `(store)` line
where it accepts `(user)` today.

**4. Integration in existing skills (each a few lines, each gated on `docs/RELEASES.md` existing):**

- **`/esq:land`, after the merge:**
  - If the merged diff touches `Bundled paths`, add one zone-3 fact line: `○ store batch — N since Play 1.2.14 · M since
    App Store 1.2.10 (reaches the apps with the next build)`.
  - **Nothing else about releasing.** Land never offers, proposes, recommends or schedules a store build, whatever the
    change (a crash fix included), the batch size or its age, and never puts one in `→ Next` or NEEDS YOU. Cutting is
    `/esq:release cut`, invoked by the owner. (A fix for something broken in a live store version may say so as a fact
    in that same line, « live in Play 1.2.14 », never as advice.)
  - When a push step meets a store `in-review` and the unit touches `Hold while in review` paths, the push ask carries
    `⚠ <store> <version> in review since <date> — this push restarts <paths>`.
- **`/esq:status`:** one fact line per store (live · in review Nd · batch N, oldest Nd · owed K), no verdict.
- **`/esq:plan`:** in a project with a ledger, device-native checks of bundled code are written as `(store)` rollout steps,
  and `## Rollout` says the change reaches app users with the next store release.
- **`/esq:harvest` / intake:** stack detection (`@capacitor/core`, `expo`, `react-native`, `pubspec.yaml`,
  `fastlane/`, `*.xcodeproj`, `android/app/build.gradle`) offers `esq release init`, with the live versions and each store's listing locales asked in its
  one question round. No ledger means no question elsewhere, ever.

**5. A new user-invoked skill, `/esq:release` (`disable-model-invocation: true`):**

- `/esq:release` is read-only: the status lines and the batch's commit subjects per store. It names the store actions
  pending on the owner (a version approved and not yet released, an owed check on a build he has), never "cut now".
- `/esq:release <store> <event>` records what the user reports from the store console ("submitted", "approved",
  "rejected 5.6", "released") through `esq release record`, one bookkeeping commit.
- `/esq:release cut [<version>] [--at <commit>] [--stores play,app-store]`: the owner picks the moment, the commit the
  batch stops at (default `HEAD`; an earlier commit leaves later changes for the next cut) and the stores. No minimum
  or maximum batch, no refusal for an "unworthy" batch.
  1. `notesBase` per store.
  2. The model writes member-facing notes per store × declared locale into `docs/releases/<version>.md` from the batch
     commits, in the UI's own labels for that locale, with no internal IDs, covering everything since **that store's live
     version**, in the paste-ready format above.
  3. `notes-check`, then bump the `Version file`.
  4. Commit, then record `built` intent.
  5. Hand back the push (the user's: esq never pushes). After the push is confirmed in-session, run each store's `**Build:**`
     command once, wait under the collect-once rule, record each build number and commit, and report the artifacts.
  6. Submissions stay the user's, and their outcomes come back through `/esq:release <store> <event>`.

  **One version number across all stores per cut** (the 1.2.14 split is the bug this prevents).

**6. An expertise module, `plugin/expertise/store-releases.md`.** It holds the policy as dated knowledge, `**Stack:**`
`@capacitor/core`, `expo`, `react-native`, `flutter`, `**Paths:**` `docs/RELEASES.md`, `fastlane/`, `android/`, `ios/`.
A draft is in Appendix A. Cross-reference `store-review.md` (the review itself), `capacitor-android.md` and
`capacitor-ios.md` (build mechanics), and keep each fact in one module.

### Constraints (esq's own, restated where they bite here)

- **Nothing pushes, nothing publishes.**
  - Store uploads, submissions and "Release this version" are the user's.
  - esq may run a project's declared build command (it produces an artifact and reaches no user) only after the user has
    pushed, inside the session that asked for the cut.
- **Never block.** A missing ledger is not a finding. A store state esq cannot know is asked once, in `/esq:release` or
  harvest's round, never mid-landing.
- **Deterministic where it can be.** The CLI owns states, transitions, dates, the batch range, locales and char limits.
  The model owns notes wording. **When to ship and what goes in is the owner's, and no part of esq computes or suggests
  it.**
- **Cost.** `esq release status` is one subprocess and one `git log`. `/esq:land` calls it once, and only when the ledger
  exists. No subagent is added anywhere.
- **README** rows for `/esq:release` and the new CLI verbs, in the same commit as the behaviour.
- **Decisions to record:**
  - `D-the-owner-decides-when-to-cut` (esq reports the batch, never proposes a build)
  - `D-notes-per-store-and-locale`
  - `D-the-batch-is-computed-from-the-live-commit`
  - `D-store-tagged-rollout-steps-wait-in-the-ledger`
  - `D-one-version-per-cut-across-stores`
  - `D-never-submit-over-a-review`

### Done looks like

- In a fixture repo with a ledger (Appendix B's real-world content is a good fixture), `esq release status` reports for
  each store: live, in review with its day count, the batch since the live commit, owed checks and the batch age, with no verdict, in
  one call.
- `esq release record app-store 1.2.15 submitted` refuses while 1.2.13 is `in-review`, and `record play 1.2.15 built
  --commit X` refuses when app-store 1.2.15 is already recorded at another commit.
- `/esq:land` on a plan with a `(store)` rollout step records `S-<id>` and does not count it as NEEDS YOU.
  `/esq:release settle` then lets `/esq:land … --from` finish.
- `/esq:land` on a unit touching bundled paths prints the one batch fact line and nothing proposing a build, even when
  the batch is large and old or the unit fixes a crash in a live version. A grep for "cut", "release" and "ship" in
  land's output on that fixture finds only the batch line.
- A project **without** `docs/RELEASES.md`: every existing test and audit is byte-identical in behaviour, and no new line
  appears in any report.
- `/esq:release cut` on the fixture writes notes whose range starts at each store's live commit, bumps the version once,
  and stops at the push. `cut --at <earlier commit>` leaves later commits in the next batch.
- `notes-check` refuses: a missing `<en-CA>` block for Play, 501 characters in one Play language, `<fr>` instead of
  `<fr-CA>`, a missing English (U.S.) localization for the App Store, `**bold**`, and a `B-767` in the text.

### Open questions — answered by the owner (2026-12-05)

1. **Ledger location:** `docs/RELEASES.md` only, no `**Ledger:**` pointer. An existing ledger elsewhere (Tamialog's
   `shell/RELEASES.md`) migrates once through `esq release import <path>`.
2. **Build dispatch:** yes. After the owner confirms the push in-session, `/esq:release cut` runs each store's `**Build:**`
   command once (they publish nothing), waits under the collect-once rule and records each build number and commit.
3. **Notes destination:** in-repo `docs/releases/<version>.md` only. Any extra publication is a project skill's, never esq's.

---

## Appendix A — draft expertise module `plugin/expertise/store-releases.md`

```markdown
---
name: store-releases
description: How to keep Play and App Store state straight and cut a store build when the owner asks — versions across stores, notes per store and locale, notes baselines, review holds. Use before cutting or submitting a store build, before writing release notes, and before pushing while a store review is pending.
---

# Store releases: Play and the App Store

**As of:** 2026-12-05

**Paths:** `docs/RELEASES.md`, `docs/releases/`, `fastlane/`, `android/app/build.gradle`, `ios/`

**Stack:** `@capacitor/core`, `expo`, `react-native`

**A project skill on the same topic wins** where the two disagree. The review itself is `esq:store-review`'s, and the
build mechanics (signing, version codes, API levels) are `esq:capacitor-android`'s and `esq:capacitor-ios`'s.

The web deploys on every push; the apps change only when a store build ships. Three clocks, one ledger.

## When to ship — the owner's call

- **The owner decides when to cut and what goes in; never propose, recommend or schedule a build.** Report the batch as
  facts (count, age, what is in it, whether it fixes something live) only when asked or as the one line after a landing.
  *Why:* a pushed change reaches the web at once and waits for the apps; how to bundle depends on things the assistant
  does not see (his review sessions, members' update habits, what else is coming), and unprompted "time to ship" nudges
  were the failure the owner named.
- **Never submit while the same store has a version in review; build anyway.** *Why:* Apple refuses a second submission
  and Play silently replaces the first. The newer build waits as built or internal.
- **While a review is pending, don't deploy the server unless the deploy is the fix.** *Why:* a single-instance restart
  drops a reviewer's tap, and they file what they see.

## Versions and notes

- **One version number per cut, across every store, from one commit.** *Why:* two stores' "1.2.14" built from different
  commits make notes, ledger and bug reports disagree.
- **Release notes cover everything since the version live in *that* store, not the last build.** *Why:* builds get made
  and never submitted, and notes cut from the last build silently drop their changes. The range is
  `git log --no-merges <live commit>..HEAD -- <bundled paths>`, user-visible changes only, in the UI's own labels, with no
  internal IDs.
- **Play:** one « Release notes » box, each language wrapped in its Play tag (`<fr-CA>…</fr-CA>`), ≤ 500 characters per
  language, plain text. A listing language with no block shows the default language's notes. **App Store:** « What's New
  in This Version » per localization, filled separately, ≤ 4000 characters, plain text; none on a first version.
- **A locale is a language with a regional variant, not a country.** fr-CA, en-CA and en-US are picked by the device
  language; the storefronts are a separate setting, and each store's locale list is its own. Write each block in its
  locale's words, quoting the app's labels as the app shows them in that language; identical en-CA and en-US blocks are
  fine when the app has one English, and both are still written.
- **The build number is monotone across machines with no shared state** (a clock, never a run counter adopted after the
  first upload). *Why:* both stores refuse a number at or below one they have seen.

## Checks that wait for a store build

- **A device-native check of bundled code can only be closed on a store-signed install.** Record it as owed on the next
  build with its resume command, and ask for it when that build is on the owner's phone. Never ask for it on the web
  deploy. *Why:* a fix in bundled code does not exist on the phone until a build ships, and a check asked too early gets
  a false pass from the web version.
- **Play: internal track first, then promote the same release.** Uploading the same AAB again is refused (versionCode
  already exists). With managed publishing on, approval does not publish: someone presses « Publier ».
- **App Store: manual release means approval is not live.** « Pending Developer Release » waits for a press;
  « Ready for Distribution » is live.
```

## Appendix B — the real ledger this generalizes (Tamialog, 2026-12-05), usable as a test fixture

```markdown
## Right now
| Store | Live | In review | Next up | Since (notes baseline) |
|---|---|---|---|---|
| Google Play | 1.2.14 · 28677986 · a7afbb9a | — | 1.2.15 · 29263950 · 7f2171da — built, held for the batch | a7afbb9a |
| App Store | 1.2.10 · 28066118 · c8d09734 | 1.2.13 · 28654893 · 4d46ce58 (resubmitted 2026-12-01 after a 5.6 rejection) | 1.2.15 · 29263860 · 7f2171da on TestFlight — held; never while 1.2.13 is in review | 4d46ce58 once 1.2.13 is live |

## Owed on the next store build
| Check | Store | Close with |
|---|---|---|
| Full-screen account menu clears the status bar; « Se déconnecter » above the gesture bar (B-757) | both | /esq:land docs/plans/2026-11-28-account-menu-full-screen.md --from 5 |
| Two households: turn A off, restart, B still « Actif », a test push from B arrives (B-706) | Android | /esq:land docs/plans/2026-11-07-pushes-that-go-astray-fixes.md --from 3 |
| Play review sheet appears at the 20th entry on an account ≥ 14 days old (B-744) | Android | — |

## Google Play (managed publishing on)
| Version | versionCode | main | Built | State |
|---|---|---|---|---|
| 1.2.15 | 29263950 | 7f2171da | 2026-12-05 | built — held |
| 1.2.14 | 28677986 | a7afbb9a | 2026-11-28 | live 2026-11-29 |
| 1.2.13 | 28654952 | 4d46ce58 | 2026-11-28 | live (superseded) |
| 1.2.12 | 28601525 | 6cabff0b | 2026-11-27 | skipped |
| 1.2.6 | — | — | 2026-11-12 | skipped (crashed at launch, internal only) |

## App Store (manual release)
| Version | Build | main | Built | State |
|---|---|---|---|---|
| 1.2.15 | 29263860 | 7f2171da | 2026-12-05 | internal (TestFlight), held |
| 1.2.14 | 28829118 | b8dae756 | 2026-11-30 | internal, skipped |
| 1.2.13 | 28654893 | 4d46ce58 | 2026-11-28 | in review — rejected 5.6 2026-12-01, resubmitted same day |
| 1.2.10 | 28066118 | c8d09734 | 2026-11-21 | live |
| 1.2.7 | 27520923 | — | 2026-11-15 | live 2026-11-21 (superseded) |
```
