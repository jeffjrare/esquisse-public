# Fixes brief: Ship the security expertise: vulnerable dependencies and mobile app security

Source: /esq:review on security-expertise-modules, 2026-12-12
Reviewed at: 9004570

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A developer on npm 10 or 11 who follows the install-script rule sets an `allowScripts` policy that npm version ignores, so unapproved `postinstall` scripts keep running while the project believes they are blocked — `plugin/expertise/dependency-security.md:35` — fix: make the npm half conditional like the pnpm half: `allowScripts` / `strict-allow-scripts` only on an npm whose config documents them (npm 12, checked 2026-12-12), and `--ignore-scripts` on developer and CI installs on any older npm — verify: `grep -nE 'allowScripts.*npm 1[0-9]|npm 1[0-9].*allowScripts' plugin/expertise/dependency-security.md` matches line 35
- A Yarn (Berry) user runs the module's production audit `yarn npm audit --environment production`, which by default covers only the active workspace's direct dependencies, and records a production view with vulnerable transitive packages as clean — `plugin/expertise/dependency-security.md:22` — fix: `yarn npm audit --all --recursive --environment production` — verify: `grep -n 'yarn npm audit --all --recursive --environment production' plugin/expertise/dependency-security.md` matches
- A project whose Renovate config is `.renovaterc.json5` (a location Renovate reads) changes its `minimumReleaseAge` and no plan or review loads dependency-security, because the path list stops at `.renovaterc.json` — `plugin/expertise/dependency-security.md:10` — fix: add `.renovaterc.json5` to `**Paths:**` — verify: `plugin/bin/esq expertise match .renovaterc.json5` lists `esq:dependency-security`
- A build or review loaded with auth-sessions (an auth change touching no Capacitor path) is told native Keychain storage belongs to `esq:capacitor-ios`, which now defers it to `esq:mobile-security`; the token-storage rule is one unannounced hop away and auth-sessions names an owner that no longer holds the fact — `plugin/expertise/auth-sessions.md:16` — fix: "A native shell's cookie origin and App-Bound Domains belong to `esq:capacitor-ios` (and the Android shell's to `esq:capacitor-android`); where a native app stores a token, to `esq:mobile-security`" — verify: `grep -n 'esq:mobile-security' plugin/expertise/auth-sessions.md` matches line 16 and `./scripts/audit.sh` passes

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
