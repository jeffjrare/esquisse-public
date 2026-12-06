---
description: What each app store has, live, in review and held, and the build cut only when you ask — the store-release ledger docs/RELEASES.md.
name: release
argument-hint: "[<store> <event> | cut [<version>] [--at <commit>] [--stores …] | init | import <path>]"
disable-model-invocation: true
model: opus
allowed-tools: Bash(esq *)
effort: medium
---
Invocation input (may be empty): `$ARGUMENTS`. When present, `$0` is the first positional argument and `$1` the second.

Keep the store-release ledger, `docs/RELEASES.md`: what Google Play and the App Store have live, in review and held, what has
been pushed since each live version (the batch), and the device checks owed on the next store build. Cut a build when the
owner asks, with one version number for every store and paste-ready notes per store and per listing language. No plan mode,
no subagents, no push.

**When to cut, what goes in and how large or old a batch may be are the owner's, every time** (`D-the-owner-decides-when-to-cut`).
This command reports facts and does what it is told. It holds no minimum, maximum or "worth it" rule, never refuses a batch for
its size, age or content, and never says a cut is due, wise or overdue — in any mode, including the read-only one.

## Announce, before anything

Print this line first, then continue with the first call in the same response:

> `/esq:release — <mode>. Bound: one esq release status, no subagents; a cut adds one notes file, two commits and, after your push, each store's build once.`

## CLI

<!-- shared:resolve-cli:start -->
`esq` comes from the plugin's `PATH`: call it directly, never probe it first (`which`, `command -v`). If that call answers "command not found", run `"$CLAUDE_PLUGIN_ROOT/bin/esq"` — same command, explicit path. Stop only when neither runs, and say so in one line; never recompute by hand what the CLI owns.
<!-- shared:resolve-cli:end -->

The CLI is the ledger's one writer: states, transitions, dates, version order, the batch range, locale codes and the notes
limits are `esq release`'s (`init`, `import`, `record`, `status`, `notes-check`, `bump`, `owe`, `settle`). Never edit a ledger
table by hand, count days, compute a batch or pick a locale code yourself; a refusal is reported with its reason and never
worked around. The model owns the notes' wording, and nothing else in this command.

**Git mutations are never issued side by side**: chain ordered writes with `&&` in one call. Each bookkeeping step below is one
commit staging only the files it names.

## Mode selection

- No argument → **status** (read-only).
- `init` or `import <path>` → **set up the ledger**.
- `cut …` → **cut**.
- `<store> <event…>` (`play submitted`, `app-store rejected 5.6`, `play released`) → **record**.
- Anything else → print the four forms above and stop.

Every mode but set-up first runs `[ -f docs/RELEASES.md ] && esq release status`. No ledger → say so in one line, name
`/esq:release init`, and stop: nothing else is read or asked.

## Status (read-only)

One `esq release status`. When its answer carries `spilled`, Read that file in the next turn. Print, per store, one fact line —
`<Store> · live <version> (<date>) · in review <version> <days>d · held <versions> · batch <count>, oldest <batchAge>d · owed <K>`,
dropping a part that is empty — then the batch's commit subjects (at most 15 per store, the rest counted). A store with
`batch: null` prints its `batchReason` instead. Identical batches of two stores print once.

Then name the store actions pending on the owner, as facts, and only these:

- a version `approved` and not live: "<Store> <version> approved since <date> — release it in the console, then `/esq:release <store> released`";
- an owed check one of whose stores has a held or live build at or above the owing plan's merge: the build holds the fix when
  `git merge-base --is-ancestor <merge> <build commit>` succeeds, `<merge>` being
  `git log -1 --merges --format=%H --grep="^merge: <the plan's **Branch:**> into "`. Print the check, the build, and
  `esq release settle <S-id> --observed "<what you saw>"` then the row's `Resume` command.

Nothing else: no word about cutting, shipping or timing. Writes nothing.

## Record what a store console said

Map the owner's words to one `esq release record <store> <version> <state> [--build N] [--commit SHA] [--note text]`:
`built` / `internal` (TestFlight, internal testing) / `submitted` (Waiting for Review) / `in-review` / `approved` (Pending
Developer Release, ready to publish under managed publishing) / `rejected` (a guideline number goes to `--note`) / `live`
(released, Ready for Distribution) / `skipped`. The version is the one the owner names, else the store's only version in a
state that can take that event (from `status`); two candidates → ask which, once. A refusal (a pending review on that store,
an illegal transition, a version below the store's highest) is printed verbatim and nothing is committed. On success:
`git add docs/RELEASES.md && git commit -m "release: <store> <version> <state>"`, then the store's new fact line.

## Cut

`/esq:release cut [<version>] [--at <commit>] [--stores play,app-store]`. Defaults: the version is the highest recorded on any
store with its last segment plus one, `--at` is `HEAD`, the stores are every ledger store. Requires a clean tree (stop and name
the dirty paths otherwise).

1. **Facts.** `esq release status --at <commit>`. When its answer carries `spilled`, Read that file in the next turn. Each store's notes cover **its own** batch — everything since that store's
   live commit (`notesBase`), never since its last build (`D-notes-per-store-and-locale`). An empty batch is reported and the cut
   goes on: the owner asked.
2. **Labels.** Read the app's locale files once (`git ls-files` for `locales/`, `i18n/`, `messages/`, `*.po`, `fr.json`,
   `en.json`), and the diffs of batch commits whose subject alone does not say what a member sees. Notes quote the app's labels
   exactly as each locale shows them.
3. **Notes.** Write the ledger's `**Notes:**` path (default `docs/releases/<version>.md`) in exactly this shape, one Play block
   per declared Play locale and one App Store localization per declared App Store locale, in the ledger's order:

   ~~~~markdown
   # <version>

   ## Google Play
   Paste into: Play Console › the release › Release notes

   ```text
   <xx-YY>
   …
   </xx-YY>
   ```

   ## App Store
   Paste into: App Store Connect › the version › each localization › What's New

   ### <App Store Connect name> (<code>)
   ```text
   …
   ```
   ~~~~

   Each block is plain text in its locale's own words (fr-CA « courriel », never « e-mail »), what a member sees and can do,
   user-visible changes only, with no backlog or decision id, commit hash or file path. Identical en-CA and en-US blocks are
   fine when the app has one English; both are still written. The App Store Connect name is the localization's name there
   (`French (Canada)`, `English (U.S.)`). A store left out by `--stores` gets no section.
4. **Guard.** `esq release notes-check <notes file>`. On a refusal, rewrite only the blocks it names and run it again; it is a
   format and reference guard, never a judge of wording.
5. **Bump and commit.** At `HEAD`: `esq release bump <version> && git add <version file> <notes file> && git commit -m
   "release: cut <version>"`. The new commit is **the cut commit**. Then `esq release record <store> <version> built --commit
   <cut commit>` for each store of the cut, and `git add docs/RELEASES.md && git commit -m "release: record <version> built"`.
   - **`--at <c>` with `<c>` ≠ `HEAD`** builds that commit, not the tip: `git switch -c esq/release-<version> <c>`, write the
     notes file, `esq release bump`, commit `release: cut <version>` there — that is the cut commit — then `git switch -`. On
     the branch you came from, write the same notes file and bump, commit `release: cut <version>`, record each store
     `built --commit <cut commit>` and commit `release: record <version> built`. Commits after `<c>` stay in the next batch.
     A refusal on the release branch (a `<c>` older than the ledger) is reported verbatim, the cut stopped there, back on the
     branch you came from.
6. **The push is the owner's.** Hand it over in one line: the branch to publish (and `esq/release-<version>` with `--at`), and
   that the builds run once the owner says the push is done. esq never pushes and spells no push command. Stop here and wait.
7. **Builds, after the owner confirms the push in this session.** Run each cut store's `**Build:**` command once, `{ref}`
   replaced by the cut's branch (`esq/release-<version>` with `--at`, else the current branch). With `--at` and no `{ref}` in a
   store's command, print the command and "not run — it would build the tip, not <c>" instead. A store with no `**Build:**`
   says so and is skipped.
   <!-- shared:collect-once:start -->
   - **Collect a finite background check once, keeping the cache warm.** Wait under a deadline or on actual process/task completion, never with an unbounded sentinel or a tight status poll. A wait that can pass 4 minutes is taken in foreground slices of at most 4 minutes each (a wait bounded under 240 s that returns as soon as the run ends), then the output is read once: a turn idle past 5 minutes rewrites the whole context at 1.25×, a slice re-reads it at 0.1×. Use the collection primitive named by the launch result; do not assume an unavailable `TaskOutput` or `BashOutput`.
   <!-- shared:collect-once:end -->
   When a run reports a build number (a `versionCode`, a CFBundleVersion), fill the blank cell with
   `esq release record <store> <version> built --build <N>`; then one `git add docs/RELEASES.md && git commit -m "release:
   record <version> builds"`. A number the output does not show stays blank: say `/esq:release <store> built <N>` fills it.
8. **Report** the notes file, each store's build outcome and artifact (run URL, file), and what is left to the owner:
   uploading or promoting where the command did not, submitting, and releasing. Submissions stay the owner's; their outcomes come
   back through `/esq:release <store> <event>`.

## Set up the ledger

Only the owner starts this: `/esq:release init`, or a yes to `/esq:harvest`'s ledger question, which runs the same `init`; no other command creates the ledger.

- **`init`**: ask once, in one message, for what the repository cannot show: each store's live version, its commit and date,
  and each store's listing locales (default first). Propose the rest from the tree and let the owner correct it in the same
  answer: `**Stores:**`, `**Bundled paths:**` (what ships inside the app binary), `**Hold while in review:**` (paths whose
  deploy restarts what a reviewer taps), `**Version file:**` (a JSON file such as `package.json`, or none), each store's
  `**Build:**` command (with `{ref}` where it takes a ref). Then one `esq release init -` with the JSON (`stores`,
  `bundledPaths`, `holdPaths`, `versionFile`, `build`, `notes`, `locales`, `live`) on stdin, and `git add docs/RELEASES.md &&
  git commit -m "release: init ledger"`. A refusal names the field; fix that field only.
- **`import <path>`**: a legacy ledger kept elsewhere. It needs an initialized, empty ledger: run `init` first when there is
  none, then `esq release import <path>`. A refusal names the row it could not place; report it verbatim and leave the
  legacy file as it is. On success, commit `release: import <path>`.

## Report

Lead with the headline (the fact lines, the version cut, or the state recorded), then what needs the owner (the push, a
console action, a build number to fill), then the next action. Report the time a cut spent, builds included.
