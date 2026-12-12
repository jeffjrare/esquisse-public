# Ship the security expertise: vulnerable dependencies and mobile app security

**Branch:** esq/security-expertise-modules

**Origin:** main

**Reviewed at:** f85a59303329d63f8cdd64fc13dbedd37eca8178

## Context
The user named two catalog gaps on 2026-12-09 (B-230, B-231). Dependencies today get one rule at the bottom of `esq:web-security` ("audited and locked"): nothing on reading an advisory, bumping a transitive package, spotting an abandoned or typosquatted one, or telling an urgent bump from a routine one. Mobile security has fragments spread over `esq:capacitor-android` (signing, `assetlinks.json`, the WebView origin) and `esq:capacitor-ios` (Keychain for a bearer token), with no owner for secrets in the native bundle, secure storage, deep-link and WebView trust, certificate pinning or what a decompiled APK/IPA shows. The reference stack ships Capacitor 8 from day one and pnpm with `minimumReleaseAge`, so both domains reach every app esq builds for this user.

## Goal
A developer whose change adds or bumps a dependency, or touches a Capacitor app's shell, gets from `/esq:plan`, `/esq:build` and `/esq:review` the rules (mechanism, *why*, *fix*, *check*) that keep a vulnerable or malicious package and a leaky mobile app from reaching users, with no configuration.

## Done looks like
- A plan or review touching a `package.json`, a lockfile, `pnpm-workspace.yaml`, `.npmrc` or a Dependabot/Renovate config loads `esq:dependency-security` from `esq expertise match`; a change touching `capacitor.config.*`, `AndroidManifest.xml`, `Info.plist`, an entitlements file, the network security config or a deep-link or secure-storage file loads `esq:mobile-security`.
- A new session in a project depending on `@capacitor/core`, `@capacitor/android` or `@capacitor/ios` names `mobile-security.md`; a project depending on none hears of neither new module (dependency-security has no package that signals it, so it is never announced, only matched).
- `/esq:review security` reads both modules when their entry is matched or in the stack, or the code shows their domain.
- Faced with an advisory, the module tells the developer whether the bump is same-day or routine, from exposure, exploitability, evidence of compromise and whether the package ships to production or only builds.
- One writer per fact: the bundler's public env prefixes stay `esq:web-security`'s, `assetlinks.json` and signing `esq:capacitor-android`'s, the iOS origin and cookie model `esq:capacitor-ios`'s, session cookies `esq:auth-sessions`'s. The new modules point to these, and web-security's dependency rule becomes a pointer. No module names a client project or a person.

## Approaches considered
1. **Two new modules under the existing expertise contract, plus pointer edits in the modules they take a fact from (chosen).** *Benefit:* zero code; `check-plugin.sh`, `check-structure.sh`, `esq expertise match` and the SessionStart hook already validate, list, match and announce a new file. *Limit:* dependency-security has no package that signals its domain (every npm project would), so it reaches a phase only through manifest and lockfile paths, which is exactly when a dependency changes.
2. **Extend web-security with a dependency section and the two Capacitor modules with a security section each.** It loses: web-security's paths (routes, middleware) never match a lockfile, so the dependency rules would not load when a dependency changes; and mobile security split across two platform modules would state Keychain and Keystore, deep links and pinning twice.

The blind Codex counter-plan reached the same structure (two modules, pointers, no code). Merged from it: build-time dependencies count in the urgency judgment, and pinning is written as a threat-model decision with rotation and recovery. Rejected: new catalog tests and changing the exact `ios/` preflight expectation; the format is held by `check-plugin.sh`, matching by the `(auto)` steps below, and mobile-security does not list `ios/` or `android/`, so no existing assertion moves.

## Recommendation
Approach 1, built as expertise batches 4 and 5 were: one task per module with its README row in the same commit.
- **Owning component** (ARCHITECTURE § `plugin/expertise/<name>.md` + `plugin/lib/expertise.mjs`): the modules own the knowledge. No CLI, hook or check change. A module the parsed format cannot express is a defect in `plugin/lib/expertise.mjs`, not a reason to bend the format.
- **Each module keeps the "documented, not yet tested in a shipped project" paragraph**, the 180-day line and project-skill precedence, and every *check* runs against the developer's own tree, build artefact or development server, never a deployed service.
- **New `dependency-security`** (B-230) owns:
  - *Reading an advisory:* `npm audit --omit=dev` / `pnpm audit --prod`, OSV (`osv-scanner` over the lockfile) and the host's alerts; an advisory names a version range and a vulnerable function, so applicability is checked against what the app calls.
  - *Urgent vs. routine:* exposure and exploitability decide, never the severity label or the dependency kind alone. Same day for a malicious or compromised release (remove, rotate every secret the install could read), a finding known to be exploited whatever its label, or a critical/high reachable from an exposed path; a build or install-time tool counts as exposed when it runs with CI's secrets or writes the shipped artefact. Routine (next batch) for a finding the app cannot reach and no build step executes with credentials. The module walks three cases: a reachable CI-tool vulnerability (urgent), an actively exploited moderate (urgent), an unreachable production finding (routine).
  - *Lockfile and installs:* the lockfile committed, frozen installs in CI and deploys (`npm ci`, `pnpm install --frozen-lockfile`); a minimum release age (pnpm `minimumReleaseAge`, Renovate `minimumReleaseAge`/Dependabot cooldown) so a hijacked release is usually yanked before it is installed; install scripts off by default (pnpm's allow-list, `--ignore-scripts`).
  - *Transitive bumps:* the parent's update first; else an override (`overrides`, `pnpm.overrides`, `resolutions`) scoped to the vulnerable range with a note naming when to remove it; the check is `npm ls <pkg>` / `pnpm why <pkg>` showing one fixed version.
  - *Choosing a package:* exact name against the registry (typosquats, scope confusion, a name an AI suggested that does not exist), publisher and repository link, age and download count, last publish and open security issues for abandonment; replace, fork or vendor an abandoned one.
  - It points to web-security for secrets in the bundle; OWASP A03:2025 stays cited in web-security's list.
  - **Paths:** `package.json`, `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `yarn.lock`, `.npmrc`, `.yarnrc.yml`, `dependabot.yml`, `renovate.json`, `renovate.json5`, `.renovaterc`, `.renovaterc.json`. No **Stack:** line.
- **New `mobile-security`** (B-231) owns:
  - *Secrets in the app bundle:* everything in an APK/IPA is readable (the web assets under `assets/public` or `App/public`, `strings.xml`, `Info.plist`, native libraries); a key the app holds is a publishable one, restricted at the provider (API key restrictions by package and certificate, bundle id), and the server enforces every rule. The bundler's env prefixes stay web-security's.
  - *Secure storage:* tokens and secrets in the Keychain/Keystore through a secure-storage plugin, never in `@capacitor/preferences` (SharedPreferences/UserDefaults), `localStorage` or IndexedDB; deleted on sign-out; the iOS Keychain survives a reinstall, so first launch clears stale items.
  - *Deep links:* every parameter from `appUrlOpen` is untrusted input, routed through an allow-list of in-app routes, never a URL loaded in the WebView or an action taken without confirmation; tokens only over verified App Links / Universal Links (the `assetlinks.json` content stays capacitor-android's), never a custom scheme any app can register.
  - *WebView trust:* any page the WebView loads gets the whole native bridge, so `server.allowNavigation` stays empty or exact, external links open in the system browser, no cleartext (`cleartext`, `usesCleartextTraffic`, ATS exceptions), WebView debugging off in release.
  - *Certificate pinning:* a threat-model decision, not a default; when taken, pin the public key with a backup pin, a rotation plan and an expiry the app can outlive, because a wrong pin bricks every install until a store update.
  - *What decompiling reveals:* `apktool`/`jadx` or an unzipped IPA show every endpoint, string and the whole JS; minification and R8 slow reading, root or jailbreak detection is not a control; the check is to unzip the release artefact and grep it for each secret prefix and internal host.
  - It points to capacitor-android and capacitor-ios for origins, signing, backups and `assetlinks.json`, to auth-sessions for the session model, to web-security for the bundler prefixes.
  - **Paths:** `capacitor.config.*`, `AndroidManifest.xml`, `Info.plist`, `*.entitlements`, `network_security_config.xml`, `apple-app-site-association`, `*deeplink*`, `*Deeplink*`, `*DeepLink*`, `*deepLink*`, `*deep-link*`, `*secureStorage*`, `*SecureStorage*`, `*secure-storage*`, `*keychain*`, `*Keychain*`, and the directory spans `*deeplink*/`, `*deepLink*/`, `*deep-link*/`, `*secure-storage*/` so a handler filed under `deep-links/` matches whatever its file name. Not `android/` or `ios/`: every Gradle or Xcode edit would load it, and `tests/cli/expertise.test.mjs`'s exact `ios/` preflight expectation stays true. **Stack:** `@capacitor/core`, `@capacitor/android`, `@capacitor/ios`.
- **Pointer edits:** web-security's `## Dependencies` section becomes one line pointing to dependency-security, its description loses "or dependencies", its scope paragraph names the new owner, and its README row loses "audited and locked dependencies"; capacitor-android's "token storage (Keystore-backed) becomes the question" and capacitor-ios's Keychain bullet each point to mobile-security, and capacitor-android's custom-scheme sentence in its `assetlinks.json` rule becomes a pointer (its `assetlinks.json` and signing guidance stays); `plugin/skills/review/references/security-audit.md`'s join list gains mobile-security on the same terms as the others, and dependency-security joining whenever a `package.json` or lockfile is tracked at the audited `HEAD`, since it has no stack signal and the audit's entry-point map holds no manifest (what `/esq:review security` takes and returns is unchanged, so its README row stays).
- **Sources, checked by build before it sets `**As of:**`** (at most 3 searches per fact that changes a rule): npm docs (`npm audit`, `overrides`, `npm ci`), pnpm docs (`minimumReleaseAge`, `onlyBuiltDependencies`, `overrides`), OSV-Scanner docs, Renovate and Dependabot docs (minimum release age, cooldown), OpenSSF guidance on package selection; OWASP MASVS/MASTG, Capacitor's security guide and `allowNavigation` docs, Android network security configuration and App Links docs, Apple's Keychain and Universal Links docs, the docs of the secure-storage plugins the module names.
- Reference stack: pnpm workspace with `minimumReleaseAge: 1440`, Capacitor 8 shell in `shell/` (`/home/jeffgirard/.config/esq/stack.md`); remedies stay conditional so npm, yarn and other shells read them too.

## Security notes
The modules are guidance, not code, but they set what esq writes into every user's app: a check that tells a developer to run an exploit, or a remedy that disables a control, would ship that hole. Every *check* targets the developer's own tree, artefact or development server; no module carries a working exploit or a real secret, and "pinning" and "root detection" are presented with their failure modes, never as proof the app is secure.

## Phases

### Phase 1 — Dependencies: advisories, lockfiles, bumps and packages to refuse
- **Goal:** a change that adds or bumps a dependency loads dependency-security, which says how urgent each advisory is and how to fix a transitive one, and web-security points to it instead of holding its own rule.
- **Files touched:** `plugin/expertise/dependency-security.md` (new), `plugin/expertise/web-security.md`, `plugin/skills/review/references/security-audit.md`, `README.md`
- **Expertise:** `esq:web-security` (read so the new module takes its dependency rule and points back for bundle secrets)
- **Tasks:**
  - Task 1.1: add `dependency-security` (Recommendation's ownership, paths and sources) with its README row; in the same commit, web-security's `## Dependencies` becomes a one-line pointer, its description drops "or dependencies", its scope paragraph names the owner, its README row drops "audited and locked dependencies", and security-audit.md's join list gains `esq:dependency-security`, joined whenever a `package.json` or lockfile is tracked at the audited `HEAD`. Record in the execution log the sources and dates checked.
- **Verification:**
  - `(auto)` `git grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/dependency-security.md` — no match (exit 1).
  - `(auto)` `plugin/bin/esq expertise match backend/package.json pnpm-lock.yaml pnpm-workspace.yaml .github/dependabot.yml .renovaterc.json frontend/src/App.tsx` — dependency-security lists the first five paths and not `App.tsx`; `unread` is empty.
  - `(auto)` `grep -nE 'npm ci|npm audit' plugin/expertise/web-security.md` — no match (exit 1): the rule lives in dependency-security only.
  - `(auto)` `grep -c 'esq:dependency-security' plugin/skills/review/references/security-audit.md plugin/expertise/web-security.md` — each file counts at least 1.

### Phase 2 — Mobile: the bundle, storage, deep links, the WebView, pinning
- **Goal:** a change to a Capacitor app's shell loads mobile-security, a Capacitor session hears of it at start, and the unit passes the audit.
- **Files touched:** `plugin/expertise/mobile-security.md` (new), `plugin/expertise/capacitor-android.md`, `plugin/expertise/capacitor-ios.md`, `plugin/skills/review/references/security-audit.md`, `README.md`
- **Expertise:** `esq:capacitor-android`, `esq:capacitor-ios`, `esq:auth-sessions`, `esq:web-security` (each read so the new module points to it instead of restating it)
- **Tasks:**
  - Task 2.1: add `mobile-security` (Recommendation's ownership, paths, stack and sources) with its README row; in the same commit, capacitor-android's token-storage sentence, its custom-scheme sentence and capacitor-ios's Keychain bullet point to it, and security-audit.md's join list gains `esq:mobile-security`. Record in the execution log the sources and dates checked, and which rules stay unverified on a device.
- **Verification:**
  - `(auto)` `git grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/mobile-security.md` — no match (exit 1).
  - `(auto)` `plugin/bin/esq expertise match shell/capacitor.config.ts shell/android/app/src/main/AndroidManifest.xml shell/android/app/src/main/res/xml/network_security_config.xml shell/ios/App/App/App.entitlements frontend/src/lib/deepLinks.ts frontend/src/deep-links/handler.ts frontend/src/App.tsx shell/android/app/build.gradle` — mobile-security lists the first six paths and neither `App.tsx` nor `build.gradle`; `unread` is empty.
  - `(auto)` `grep -niE 'custom (URL )?scheme' plugin/expertise/capacitor-android.md` — every hit points to `esq:mobile-security` rather than stating the rule.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"@capacitor/core":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names `mobile-security.md`.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","next":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names neither `mobile-security.md` nor `dependency-security.md`.
  - `(auto)` `./scripts/audit.sh` — PASS: plugin and structure (24 skills, 27 expertise modules, each in the README's `## Expertise`, descriptions within 460 characters), the product suites and conformance.

## Rollout
- `(user)` Publish the release with `./scripts/update.sh`, then confirm that a new session in a project depending on `@capacitor/core` opens with the esq expertise line naming `mobile-security.md`.

## Risks
- **Pre-mortem: the dependency rules never load when they matter.** A bump made by a bot PR or a one-line `pnpm up` has no plan; only `/esq:review` of that change matches the lockfile path. The paths cover every manifest and lockfile name so any reviewed or planned bump loads it; a bump nobody reviews is outside what esq sees.
- **Broad spans:** `package.json` matches every manifest edit, including a script rename; one extra read, sectioned through `esq expertise read`, never a wrong rule. The near-miss paths in the match steps (`App.tsx`, `build.gradle`) guard the mobile spans.
- **Fast-aging facts:** pnpm and npm release-age options, Dependabot cooldown, secure-storage plugin names, Android cleartext defaults. Each carries its source and date; the 180-day line applies.
- **False confidence:** a clean audit, a lockfile or a pin is not proof the app is secure; each rule names what it does not cover.
- **Unverified on a device:** the mobile rules are documented, not yet tried on a shipped build; the module says so and build records which ones it could not check.

## Open questions
None: scope and order were set by the user (B-230, B-231 filed 2026-12-09; roadmap entry security-expertise in Now).

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-12

**Plan committed at:** d70ab60

**Commits:** 674eec2

**Verified:** 674eec24c3ccfcdabe009aab160b66bf395ce78d
- `git grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/dependency-security.md`
- `plugin/bin/esq expertise match backend/package.json pnpm-lock.yaml pnpm-workspace.yaml .github/dependabot.yml .renovaterc.json frontend/src/App.tsx`
- `grep -nE 'npm ci|npm audit' plugin/expertise/web-security.md`
- `grep -c 'esq:dependency-security' plugin/skills/review/references/security-audit.md plugin/expertise/web-security.md`

**What got built:** New expertise module plugin/expertise/dependency-security.md (advisory reading, same-day vs routine with three worked cases, frozen installs, minimum release age, install-script allow-lists, scoped transitive overrides, package choice), matched on every manifest, lockfile, workspace/registry and Dependabot/Renovate path with no Stack line; web-security's dependency rule is now a one-line pointer, security-audit.md joins the module whenever a package.json or lockfile is tracked at HEAD, and the README table gains its row while web-security's loses 'audited and locked dependencies'.

**Verification:**
- (auto) git grep -niE '<project-trace pattern>' -- plugin/expertise/dependency-security.md — no match, exit 1 (file staged intent-to-add so git grep saw it)
- (auto) plugin/bin/esq expertise match backend/package.json pnpm-lock.yaml pnpm-workspace.yaml .github/dependabot.yml .renovaterc.json frontend/src/App.tsx — esq:dependency-security matched the first five, not App.tsx; unread []
- (auto) grep -nE 'npm ci|npm audit' plugin/expertise/web-security.md — no match, exit 1
- (auto) grep -c 'esq:dependency-security' security-audit.md web-security.md — 1 and 2
- (extra, targeted) ./scripts/check-plugin.sh and ./scripts/check-structure.sh — 26 expertise modules validate, README coverage clean; node --test tests/cli/expertise.test.mjs tests/hooks/session-expertise.test.mjs — 16 pass (1.3 s). Whole ./scripts/audit.sh left to Phase 2, the plan's last phase, which runs it as written.

**Surprises / decisions made during execution:** - Sources and dates checked 2026-12-12: pnpm settings (dependency-resolution: minimumReleaseAge in minutes, default 1440 in pnpm 11, minimumReleaseAgeExclude; build: allowBuilds replaced onlyBuiltDependencies in v11, strictDepBuilds default true, unreviewed builds blocked); npm v12 config (min-release-age in days, default null; allow-scripts / strict-allow-scripts / ignore-scripts) and package.json overrides (nested and version-keyed); OSV-Scanner V2 usage (scan source -L, --recursive); Dependabot options reference (cooldown default-days etc., version updates only, never security updates); Renovate configuration options (minimumReleaseAge as a duration string); OpenSSF Concise Guide for Evaluating Open Source Software. Not checked against a source: the yarn audit/immutable flags and CISA KEV wording, stated as general practice.
- The plan's Recommendation said pnpm `onlyBuiltDependencies`; pnpm 11 replaced it with `allowBuilds`, so the module names allowBuilds and notes the replacement.
- dependency-security does not point to esq:mobile-security yet: that module lands in Phase 2 and dependency-security.md is not in Phase 2's file list; web-security stays the named owner of bundle secrets.

**Backlog candidates:** None.

**For Phase 2:** 1. security-audit.md's step-3 join list now ends with a sentence on esq:dependency-security; add esq:mobile-security to the stack/matched list in the preceding sentence. 2. The README table sits alphabetically except the existing deploy-vps/credits-and-abuse order; insert mobile-security after landing-seo. 3. git grep on a new untracked file exits 1 trivially: stage it intent-to-add (git add -N) before the project-trace grep so the check actually reads the file; check-plugin now counts 26 modules, so 27 after mobile-security as the audit step expects.

### Phase 2 — completed 2026-12-12

**Plan committed at:** edd8f40

**Commits:** b385468

**Verified:** b38546859fd11c799746d9b0a4c076955716f1eb
- `git grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/mobile-security.md`
- `plugin/bin/esq expertise match shell/capacitor.config.ts shell/android/app/src/main/AndroidManifest.xml shell/android/app/src/main/res/xml/network_security_config.xml shell/ios/App/App/App.entitlements frontend/src/lib/deepLinks.ts frontend/src/deep-links/handler.ts frontend/src/App.tsx shell/android/app/build.gradle`
- `grep -niE 'custom (URL )?scheme' plugin/expertise/capacitor-android.md`
- `d=$(mktemp -d) && printf '{"dependencies":{"@capacitor/core":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","next":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `./scripts/audit.sh`

**What got built:** New expertise module plugin/expertise/mobile-security.md (secrets in the APK/IPA, Keychain/Keystore storage and the iOS reinstall clear, deep links as untrusted input and tokens only over verified links, allowNavigation and cleartext and WebView debugging, pinning as a decision with backup pin and expiry, what decompiling shows), matched on the Capacitor config, manifest, plist, entitlements, network security config and deep-link/secure-storage paths and announced on @capacitor/core|android|ios; capacitor-android's token-storage and custom-scheme sentences and capacitor-ios's Keychain bullet now point to it, security-audit.md joins it, and the README table gains its row.

**Verification:**
- (auto) git grep -niE '<project-trace pattern>' -- plugin/expertise/mobile-security.md — no match, exit 1 (file staged intent-to-add first so git grep read it)
- (auto) plugin/bin/esq expertise match <8 paths> — esq:mobile-security matched the first six, neither App.tsx nor build.gradle; unread []
- (auto) grep -niE 'custom (URL )?scheme' plugin/expertise/capacitor-android.md — one hit: 'Which links may carry a token, and why a custom URL scheme may not, is esq:mobile-security's.'
- (auto) SessionStart hook with @capacitor/core — additionalContext names mobile-security.md
- (auto) SessionStart hook with react/next/express/tailwindcss/zod — additionalContext names neither mobile-security.md nor dependency-security.md
- (auto) ./scripts/audit.sh — exit 0, 'Clean — 7 checks (product)': 24 skills and 27 expertise modules validate, README coverage clean, conformance intact, product suites green (29 s wall-clock)

**Surprises / decisions made during execution:** - Sources and dates checked 2026-12-12: Capacitor security guide (no secrets in app code, Keychain/Keystore for tokens, custom schemes claimable by any app, PKCE), Capacitor config reference (allowNavigation default [], server.cleartext, android.allowMixedContent and both webContentsDebuggingEnabled default false, androidScheme https), Capacitor deep-links guide (appUrlOpen examples route the path unvalidated), Android network security configuration (cleartext off by default from API 28; SPKI SHA-256 pin-set with backup pin and expiration), @aparajita/capacitor-secure-storage README (Capacitor 8; Keychain on iOS, Keystore AES-GCM on Android; iOS keeps Keychain data after uninstall), OWASP MASVS control groups (RESILIENCE separate from the controls). Not checked against a source: Apple's Associated Domains page (rendered no body), the bridge exposure of allowNavigation origins (secondary sources and Capacitor's Bridge.java as reported, not read), iOS NSPinnedDomains and NSAllowsArbitraryLoads wording, the WebView ignoring native pinning plugins — stated as general practice.
- Unverified on a device (no device or build in this repo): every *check* in the module — the run-as storage read, the reinstall sign-out, the adb/simctl deep-link probes, an external link leaving the app, the proxy refusal under a pin set, and the unzip-and-grep of a release artefact.
- A secondary search reported a 2026 Capacitor advisory on remote content at the app origin; not verified at its source, so the module does not cite it.
- dependency-security still names web-security as bundle-secret owner and does not point to mobile-security: dependency-security.md is outside this phase's file list.

**Backlog candidates:** None.

**For Phase 3:** Last phase: the unit is ready for /esq:review. The release (./scripts/update.sh) and the SessionStart confirmation in a Capacitor project are the plan's (user) rollout.

### Phase 2 — reverified 2026-12-12

**Reverified by:** security-expertise-modules-fixes item 4

**Verified:** 636fffd629e6fab8ec60f5b40456b207f2b64917
- `./scripts/audit.sh`
