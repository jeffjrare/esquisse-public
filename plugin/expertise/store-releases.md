---
name: store-releases
description: Keeping Google Play and App Store state straight and cutting a store build when the owner asks — one version across stores, notes per store and listing language, the notes baseline, never submitting over a pending review. Use before cutting, submitting or releasing a store build, before writing release notes, and before pushing server code while a store review is pending.
---

# Store releases: Play and the App Store

**As of:** 2026-12-05

**Paths:** `docs/RELEASES.md`, `docs/releases/`, `fastlane/`, `android/app/build.gradle`, `ios/`, `pubspec.yaml`

**Stack:** `@capacitor/core`, `expo`, `react-native`

**If today is more than 180 days past `**As of:**`, say so in one line before relying on a store limit or a console label, and keep going.**

**A project skill on the same topic wins** where the two disagree. The review itself is `esq:store-review`'s; the build mechanics (signing, version codes, API levels, toolchains) are `esq:capacitor-android`'s and `esq:capacitor-ios`'s. Which language a block is written in, and its regional words, follow `esq:i18n-fr-en`. In an esq project, `docs/RELEASES.md` holds the state these rules read, written only by `esq release`, and `/esq:release` is the command.

The web deploys on every push; the apps change only when a store build ships. Three clocks, one ledger.

## When to ship: the owner's call

- **The owner decides when to cut and what goes in; never propose, recommend or schedule a build.** Report the batch as facts (count, age, what is in it, whether it fixes something live) only when asked, or as the one line after a landing. *Why:* a pushed change reaches the web at once and waits for the apps, and how to bundle depends on things the assistant does not see (the owner's review sessions, how often members update, what else is coming). Unprompted "time to ship" nudges are the failure this rule exists for.
- **Never submit while the same store has a version waiting for or in review; build anyway.** *Why:* App Store Connect allows one app version submission under review per platform at a time ([submitting for review](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/overview-of-submitting-for-review), checked 2026-12-05), and "Waiting for Review" already counts. Play Console refuses a new release on a track while one is outstanding, and a release in review has to be removed from the Publishing overview first ([prepare and roll out a release](https://support.google.com/googleplay/android-developer/answer/9859348), checked 2026-12-05), which restarts its review. The newer build waits as built or internal.
- **While a review is pending, hold the deploys that restart what a reviewer taps, unless the deploy is the fix.** The mechanism is `esq:store-review`'s; the ledger's `**Hold while in review:**` names the paths.

## Versions and notes

- **One version number per cut, across every store, from one commit.** *Why:* two stores' "1.2.14" built from different commits make the notes, the ledger and every bug report disagree. The build number is separate and per store: monotone, never reused (`esq:capacitor-android` for `versionCode`, `esq:capacitor-ios` for the build number).
- **Release notes cover everything since the version live in *that* store, not since the last build.** *Why:* builds get made and never submitted, and notes cut from the last build silently drop their changes. The range is `git log --no-merges <live commit>..<cut> -- <bundled paths>`, so two stores on different live versions get different notes for one version. User-visible changes only, in the UI's own labels, with no internal ids, hashes or paths.
- **Play: one "Release notes" box, every language in it, each wrapped in its Play language tag on its own lines** (`<fr-CA>` … `</fr-CA>`), up to 500 Unicode characters per language, plain text ([prepare and roll out a release](https://support.google.com/googleplay/android-developer/answer/9859348), checked 2026-12-05). Play's help does not say what a listing language with no block shows (checked 2026-12-05): write a block for every listing language, so nothing depends on it.
- **App Store: "What's New in This Version" per localization, filled separately**, up to 4000 characters, plain text; it is not available on an app's first version and required on every later one ([platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), checked 2026-12-05).
- **A locale is a language with a regional variant, not a country.** fr-CA, en-CA and en-US are chosen by the device language; the storefronts an app is sold in are a separate setting, and each store's locale list is its own. Use the store's own code (Play `fr-CA`, never `fr`). Write each block in its locale's words, quoting the app's labels as the app shows them in that language; identical en-CA and en-US blocks are fine when the app has one English, and both are still written.

## Checks that wait for a store build

- **A device-native check of bundled code can only be closed on a store-signed install.** Record it as owed on the next build with its resume command, and ask for it when that build is on the owner's phone, never on the web deploy. *Why:* a fix in bundled code does not exist on the phone until a build ships, and a check asked too early gets a false pass from the web version.
- **Play: test on the internal track, then promote the same release** (`esq:store-review`). **With managed publishing on, approval does not publish:** approved changes wait until someone publishes them from the Publishing overview ([managed publishing](https://support.google.com/googleplay/android-developer/answer/9859654), checked 2026-12-05). Record such a version `approved`, not `live`.
- **App Store: with a manual release, approval is not live.** "Pending Developer Release" means accepted and waiting for the developer to release it; "Ready for Distribution" means accepted and released ([app and submission statuses](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-submission-statuses), checked 2026-12-05). Record the first `approved` and the second `live`.
