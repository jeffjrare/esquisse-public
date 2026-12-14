# Ship two UI expertise modules: navigation that keeps your place, charts that read at first glance

**Epic:** esq-decides-implementation-detail

**Branch:** esq/ui-expertise-batch

**Origin:** main

**Reviewed at:** 55633314b07f4ae49f0dd266b45c905ac68cbaa4

## Context
B-240 and B-241 (ideas slate 2026-12-13, items 13 and 14) are two gaps in the UI side of the expertise catalog, which has 28 modules. Navigation: `esq:forms-and-failures` keeps filters and tabs in the URL, and `esq:motion-and-states` § Mobile patterns says what a bottom bar and a sheet look like. Neither says what list → detail → Back must restore (scroll position, the item, focus), what each phone tab's own history is, or what the platform's Back closes first. Charts: `esq:design-system` mentions charts only to let their series colours stay fixed across themes, and `esq:visual-craft` § The generic defaults rejects the hero-metric template ("a big number, a small label, supporting stats") but replaces it with one line. No module says which chart answers which question, what an empty or partial chart shows, how it reads by touch, or what its accessible equivalent is. So an app esq builds gets a list that scrolls back to the top after every Back, and a dashboard laid out from the template.

## Goal
A developer whose change touches routing, tabs or navigation, or a chart or dashboard, gets from `/esq:plan`, `/esq:build`, `/esq:review` and `/esq:ui` the rules (mechanism, *why*, *fix*, *check*) that make Back return a person to the item and place they left, and make a number screen readable at first glance, with no configuration. People using their app come back to where they were, and read the product owner's numbers without having to decode them.

## Done looks like
- A plan or review touching a router file, a frontend route file, a navigation directory or a tab bar loads `esq:navigation-and-history` from `esq expertise match`. Backend Express routes (`backend/src/routes/*.ts`, `backend/src/router.ts`), `Button.tsx` and `email.ts` do not load it.
- A plan or review touching a chart component, a `charts/` or `dashboard/` directory, a dashboard screen or a sparkline loads `esq:charts-and-dashboards`. `email.ts`, a backend `stats.ts`, `Detail.tsx` and `charter.md` do not load it.
- A new session in a project depending on a router package (`react-router`, `@tanstack/react-router`, `vue-router`…) names `navigation-and-history.md`. One depending on a chart library (`recharts`, `chart.js`, `echarts`, `@nivo/*`…) names `charts-and-dashboards.md`. A project depending on neither (React, Express, Tailwind, zod) hears neither.
- Faced with a list and its detail screen, the navigation module tells the developer:
  - how Back lands on the same item at the same place, including after the list was reloaded or an item was deleted (an anchor on the item, not a pixel offset; data served from cache so the page has its height before it scrolls);
  - where focus goes on a new screen, and back onto the item that opened it on Back;
  - that each primary tab on a phone keeps its own history, and what tapping the active tab does;
  - what platform Back closes first (a sheet, a dialog), and what it does at the root of an Android app;
  - one observable journey per pattern, to walk on a phone.
- Faced with a number screen, the charts module tells the developer:
  - which chart answers which question (compare, trend, part of a whole, distribution, a value against its target), and when a sentence or a table beats a chart;
  - what replaces the hero-metric template: the number with its comparison and its period, in the sentence or the chart that gives it meaning;
  - series colours that keep their identity across light and dark and are never the only cue;
  - what an empty chart, a loading chart, a chart with partial data (current period not over, gaps) and a failed chart each show;
  - reading by touch on a 360 px phone (tap, not hover);
  - an equivalent table or text for each chart.
- One writer per fact. Filters and tabs in the URL stay `esq:forms-and-failures`'s. The bottom bar's shape and sheets stay `esq:motion-and-states`'s. The focus indicator, contrast and dialog focus stay `esq:accessibility`'s. Where fixed series colours live stays `esq:design-system`'s. Time buckets in the owner's zone stay `esq:dates-and-timezones`'s, and number and date formats `esq:i18n-fr-en`'s. Each new module points to them, and the old modules' adjacent rules point back. No module names a client project, a person, a backlog ID or a decision slug.

## Approaches considered
1. **Two new modules under the existing expertise contract, plus pointer edits (chosen).** *Benefit:* no code change: `check-plugin.sh`, `check-structure.sh`, `esq expertise match` and the SessionStart hook already validate, list, match and announce a new file, as every earlier batch shipped. Each module has its own paths and stack, so it loads where its bug is written. *Limit:* a chart or a list written in a file whose name shows neither matches only through the stack signal or `/esq:ui`'s judgment.
2. **Sections inside existing modules (navigation in `motion-and-states`, charts in `design-system` or `visual-craft`).** It loses: those modules load on `components/`, `*.css` and token files, not on router or chart files, so the rule would be missing exactly where scroll restoration and chart choice are coded, and present on every styling change where it is noise. Section reads (`esq expertise read`) already keep a module cheap to consult.
3. **One combined "app screens" module.** It loses: navigation and charts share no file, no package and no rule; one module would load chart rules on every route change and the reverse.

The blind Codex counter-plan did not run: Codex answered that its usage limit was reached.

## Recommendation
Approach 1, in two phases, one module each, each phase one commit with its README row and pointer edits.
- **Owning component** (ARCHITECTURE § `plugin/expertise/<name>.md` + `plugin/lib/expertise.mjs`): the modules own the knowledge. No CLI, hook, check or skill changes; `/esq:ui` already reads every matched module. If the parsed format cannot express a module, the defect is in `plugin/lib/expertise.mjs`; the format is not bent to fit.
- **Shape, as the other modules have it:** frontmatter `name` and a description of at most 460 characters, `**As of:**`, `**Paths:**`, `**Stack:**`, the 180-day line, project-skill precedence and the scope paragraph naming the neighbours, and the "documented, not yet tested in a shipped project" paragraph naming which rules no shipped project here has verified. General rules first; framework specifics conditional (React Router 7 first, because the reference stack uses it, then TanStack Router or Vue Router only where the mechanism differs). Every *check* is a journey the developer walks on their own dev server or phone.

### `navigation-and-history` owns, one section each
- *Back returns to the item, not the top:* restore the list's scroll on Back (conditional on React Router 7, `<ScrollRestoration>` with `getKey` by location; the browser's `history.scrollRestoration` otherwise). Serve the list from cache on Back so it has its height before the restore (conditional on TanStack Query: a `staleTime` long enough that Back renders cached data, then refetches). When the list changed (reloaded, item deleted, new items above), anchor on the item's id and scroll it into view, never a stale pixel offset; after a delete from the detail screen, land on its neighbour. An infinite list restores the pages already loaded or the anchor. A new screen (not Back) starts at the top.
- *Focus follows the person:* on a new screen, focus moves to its heading (or `main`) and the document title changes, so a screen reader announces the move; on Back, focus returns to the link that opened the detail. Points to `esq:accessibility` for the focus indicator and dialogs.
- *Each tab keeps its own history:* on phones, every primary bottom-bar destination keeps its own stack and scroll; switching tabs returns to where that tab was; tapping the active tab returns it to its root, then to the top. In-page tabs and filters are URL state (points to `esq:forms-and-failures`); the bar itself is `esq:motion-and-states`'s.
- *Platform Back is predictable:* browser or Android Back closes the topmost sheet or dialog first, then pops the screen; a full-screen sheet on a phone pushes a history entry so Back closes it, a popover does not. In a Capacitor app, the hardware or gesture Back is handled (`App.addListener('backButton')`, `canGoBack`) and exits only at the root. No screen traps Back (a redirect loop after login, a modal that reopens).
- *One journey per pattern:* each section ends with the walk that proves it (scroll three screens down, open an item, Back: the same item is in view and focused; switch tabs and back; open a sheet, Back).
- **Paths:** `router.tsx`, `router.jsx`, `*Router.tsx`, `*Router.jsx`, `routes/*.tsx`, `routes/*.jsx`, `navigation/`, `*Navigation*`, `*Tabs.*`, `*TabBar*`. Not `routes/` or `router.*`: they match backend Express routers.
- **Stack:** `react-router`, `react-router-dom`, `@tanstack/react-router`, `vue-router`, `@angular/router`, `expo-router`, `@react-navigation/*`.

### `charts-and-dashboards` owns, one section each
- *The question picks the chart:* comparison → bars, sorted, starting at zero; trend over time → a line (an axis need not start at zero); part of a whole → a stacked bar, a pie only for two or three parts; distribution → a histogram; relation → a scatter; one value against a target → the number with its comparison, or a bullet. A single number or two belong in a sentence; exact values to look up belong in a table. Label series directly rather than with a legend; cap categorical series (group the rest as "Other").
- *A dashboard leads with its question:* the one figure the screen exists for comes first, with its comparison (previous period, target) and its period stated; the rest support it. This is the replacement for the hero-metric template that `esq:visual-craft` rejects. Figures use tabular numerals and the locale's formats (points to `esq:i18n-fr-en`); a daily or monthly bucket is in the owner's zone (points to `esq:dates-and-timezones`).
- *Colour carries identity, never alone:* a series keeps its colour in light and dark and across screens (where the fixed palette lives is `esq:design-system`'s exemption); a categorical palette distinguishable under colour-vision deficiency; marks meet non-text contrast against the background (points to `esq:accessibility`); a second cue (direct label, pattern, marker) wherever colour separates series.
- *Every state is drawn:* loading keeps the chart's shape; empty says what will appear and how to get there; partial data marks the period not yet over and shows a gap as a gap, never as zero; a failed chart fails alone, with its retry (points to `esq:forms-and-failures`).
- *Read by touch:* values on tap, not hover; hit areas larger than the mark; on a 360 px phone, fewer ticks, horizontal bars for long labels, no accidental horizontal scroll.
- *An equivalent for every chart:* a text summary of what it shows (`role="img"` and a name, or a caption) and the data as a table reachable by keyboard and screen reader.
- **Paths:** `charts/`, `*Chart*`, `*-chart.*`, `dashboard/`, `dashboards/`, `*Dashboard*`, `*Sparkline*`.
- **Stack:** `recharts`, `chart.js`, `react-chartjs-2`, `echarts`, `echarts-for-react`, `d3`, `@nivo/*`, `@visx/*`, `victory`, `apexcharts`, `react-apexcharts`, `@tremor/react`, `highcharts`, `@mui/x-charts`, `plotly.js`, `@observablehq/plot`, `uplot`, `vega-lite`.

### Pointer edits
- `forms-and-failures.md`, the "Where the user is lives in the URL" bullet: scroll position, focus and per-tab history are `esq:navigation-and-history`'s.
- `motion-and-states.md`, the "Navigation within reach" bullet: what each tab and Back restore is `esq:navigation-and-history`'s.
- `design-system.md`, the charts bullet: choosing a chart, its states and its equivalent are `esq:charts-and-dashboards`'s.
- `visual-craft.md`, the hero-metric line: its replacement is detailed in `esq:charts-and-dashboards`.
- README `## Expertise` gains each module's row in alphabetical order (`esq:charts-and-dashboards` after `esq:capacitor-ios`, `esq:navigation-and-history` after `esq:motion-and-states`).

### Sources, checked by build before it sets `**As of:**`
At most 3 searches per fact that changes a rule; each cited fact carries its URL and the date checked.
- Navigation: the WHATWG HTML spec or MDN for `history.scrollRestoration`; React Router 7's `ScrollRestoration` docs and TanStack Router's scroll restoration docs; Apple's Human Interface Guidelines on tab bars (each tab's own hierarchy, re-tapping); Android's back navigation and multiple back stacks guidance; Capacitor's `@capacitor/app` `backButton` docs; published research on accessible client-side routing (focus on route change).
- Charts: the Financial Times Visual Vocabulary and Datawrapper's chart-choice guidance; WCAG 2.2 1.4.1 (use of colour) and 1.4.11 (non-text contrast) and the W3C WAI complex-images tutorial; a published colour-vision-safe categorical palette (Okabe–Ito or equivalent). The `dataviz` skill, where the session has it, serves as a checklist only: every fact the module cites comes from a public source.

## Phases

### Phase 1 — Navigation keeps your place
- **Goal:** a change to routing, tabs or navigation loads navigation-and-history, a session whose stack has a router hears of it, and its neighbours point to it.
- **Files touched:** `plugin/expertise/navigation-and-history.md` (new), `plugin/expertise/forms-and-failures.md`, `plugin/expertise/motion-and-states.md`, `README.md`
- **Expertise:** `esq:forms-and-failures`, `esq:motion-and-states`, `esq:accessibility` (each read so the new module points to it instead of restating it)
- **Tasks:**
  - Task 1.1: add `navigation-and-history` (Recommendation's ownership, paths, stack and sources) with its README row; in the same commit, the forms-and-failures and motion-and-states bullets point to it. Record in the execution log the sources and dates checked, and which rules no shipped project here has verified.
- **Verification:**
  - `(auto)` `grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|household|maisonn|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' plugin/expertise/navigation-and-history.md` — no match (exit 1): no project identifier, backlog ID or decision slug.
  - `(auto)` `plugin/bin/esq expertise match frontend/src/router.tsx frontend/src/app/AppRouter.tsx 'frontend/src/routes/items.$id.tsx' frontend/src/navigation/tabs.ts frontend/src/components/BottomTabBar.tsx frontend/src/features/items/ItemTabs.tsx backend/src/routes/items.ts backend/src/router.ts frontend/src/components/Button.tsx frontend/src/lib/email.ts` — esq:navigation-and-history lists the first six paths and none of the last four; `unread` is empty.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"react-router":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names `navigation-and-history.md`.
  - `(auto)` `grep -c 'esq:navigation-and-history' plugin/expertise/forms-and-failures.md plugin/expertise/motion-and-states.md README.md` — each file counts at least 1.
  - `(auto)` `scripts/check-structure.sh` — clean: the README's `## Expertise` lists every module, the new one included.

### Phase 2 — Charts that read at first glance
- **Goal:** a change to a chart or dashboard loads charts-and-dashboards, a session whose stack has a chart library hears of it, its neighbours point to it, and the unit passes the audit.
- **Files touched:** `plugin/expertise/charts-and-dashboards.md` (new), `plugin/expertise/design-system.md`, `plugin/expertise/visual-craft.md`, `README.md`
- **Expertise:** `esq:design-system`, `esq:visual-craft`, `esq:accessibility`, `esq:forms-and-failures`, `esq:dates-and-timezones`, `esq:i18n-fr-en` (each read so the new module points to it instead of restating it)
- **Tasks:**
  - Task 2.1: add `charts-and-dashboards` (Recommendation's ownership, paths, stack and sources) with its README row; in the same commit, design-system's charts bullet and visual-craft's hero-metric line point to it. Record in the execution log the sources and dates checked, and which rules no shipped project here has verified.
- **Verification:**
  - `(auto)` `grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|household|maisonn|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' plugin/expertise/charts-and-dashboards.md` — no match (exit 1).
  - `(auto)` `plugin/bin/esq expertise match frontend/src/components/charts/RevenueChart.tsx frontend/src/features/dashboard/Overview.tsx frontend/src/pages/Dashboard.tsx frontend/src/components/Sparkline.tsx frontend/src/components/visits-chart.tsx frontend/src/lib/email.ts backend/src/services/stats.ts frontend/src/pages/Detail.tsx docs/charter.md` — esq:charts-and-dashboards lists the first five paths and none of the last four; `unread` is empty.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"recharts":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names `charts-and-dashboards.md`.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names neither `charts-and-dashboards.md` nor `navigation-and-history.md`.
  - `(auto)` `grep -c 'esq:charts-and-dashboards' plugin/expertise/design-system.md plugin/expertise/visual-craft.md README.md` — each file counts at least 1.
  - `(auto)` `./scripts/audit.sh` — PASS: plugin and structure (24 skills, 30 expertise modules, each in the README's `## Expertise`, descriptions within 460 characters), the product suites and conformance.

## Rollout
- `(user)` Publish the release with `./scripts/update.sh`, then confirm that a new session in a project depending on `react-router` opens with the esq expertise line naming `navigation-and-history.md`.

## Risks
- **Pre-mortem: the module never loads where the list or chart is written.** A list page (`ItemsPage.tsx`) or a figure tile in a generic component matches no path. The stack signal names each module at session start in any project with a router or chart library (the reference stack's `react-router` included), and `/esq:ui` reads matched modules on every screen it audits. `*List.*` was left out of the navigation paths: it matches backend allow-lists and every list component, a read paid on unrelated changes.
- **Broad spans:** `*Chart*` also matches an accounting `ChartOfAccounts.ts`, and `*Navigation*` a rare backend name. The cost is one extra read, by section, never a wrong rule; the near-miss paths in each match step guard the common false positives (backend routers, `stats.ts`).
- **Framework facts age fast:** React Router's and TanStack Router's scroll APIs, Android's predictive Back. Each carries its source and date, and the 180-day line applies; rules state the mechanism first and the API conditionally.
- **Restating a neighbour:** the URL-state, bottom-bar, focus-indicator and palette-location rules already have owners. Each phase's pointer grep proves the pointer exists; the build session cites rather than copies.

## Open questions
None: the scope was set by the user (B-240, B-241, filed from the 2026-12-13 ideas slate and queued as `ui-expertise-batch` in the roadmap), and the shape follows the expertise batches already shipped.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-13

**Plan committed at:** 58a275b

**Commits:** 3f93cf3

**Verified:** 3f93cf3cfe9f5b852bd5a61b7250a596fcbaf952
- `grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|household|maisonn|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' plugin/expertise/navigation-and-history.md`
- `plugin/bin/esq expertise match frontend/src/router.tsx frontend/src/app/AppRouter.tsx 'frontend/src/routes/items.$id.tsx' frontend/src/navigation/tabs.ts frontend/src/components/BottomTabBar.tsx frontend/src/features/items/ItemTabs.tsx backend/src/routes/items.ts backend/src/router.ts frontend/src/components/Button.tsx frontend/src/lib/email.ts`
- `d=$(mktemp -d) && printf '{"dependencies":{"react-router":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `grep -c 'esq:navigation-and-history' plugin/expertise/forms-and-failures.md plugin/expertise/motion-and-states.md README.md`
- `scripts/check-structure.sh`

**What got built:** plugin/expertise/navigation-and-history.md (Back returns to the item, focus follows the person, each tab keeps its own history, platform Back is predictable) with its README row; forms-and-failures' URL-state bullet and motion-and-states' navigation bullet now point to it.

**Verification:**
- (auto) grep for project identifiers, backlog IDs and decision slugs in navigation-and-history.md — no match, exit 1
- (auto) esq expertise match (10 paths) — esq:navigation-and-history lists exactly the first six (router.tsx, AppRouter.tsx, routes/items.$id.tsx, navigation/tabs.ts, BottomTabBar.tsx, ItemTabs.tsx), none of backend routes/items.ts, backend router.ts, Button.tsx, email.ts; unread []
- (auto) SessionStart hook with react-router dependency — additionalContext names navigation-and-history.md
- (auto) grep -c esq:navigation-and-history — forms-and-failures.md 1, motion-and-states.md 1, README.md 1
- (auto) scripts/check-structure.sh — structure clean, 24 commands, 29 expertise modules (also ran scripts/check-plugin.sh: 29 modules validate, description 435/460 chars)

**Surprises / decisions made during execution:** - Sources checked 2026-12-13: React Router ScrollRestoration (reactrouter.com/api/components/ScrollRestoration: location.key default, getKey, restores against page height at navigation end); TanStack Router scroll restoration guide (scrollRestoration, getScrollRestorationKey, data-scroll-restoration-id, useElementScrollRestoration); MDN History.scrollRestoration (Baseline widely available since 2020-01); Apple HIG Tab bars (preserving navigation state within each section); Android multiple back stacks guide; Android predictive back gesture guide (system back-to-home animations default since Android 15 for opted-in apps); Capacitor App API (backButton disables default behaviour, canGoBack, exitApp only with that handler, Android-only); Gatsby accessible client-side routing user testing (June 2019, heading focus best for screen readers). Material's re-tap-resets-scroll rule was confirmed only secondhand (the M3 page did not load), so the module states it as convention without a link.
- Rules no shipped project here has verified (named in the module's untested paragraph): anchor-based restoration after reload or delete, heading focus on route change, per-tab history in a web bottom bar, Capacitor Back handling at the root. In fact the whole module is documented practice; none of it is backed by a shipped project.
- The module's verification ran on the staged tree before the commit; the commit carries exactly that tree, so the proof is attributed to 3f93cf3.

**Backlog candidates:** None.

**For Phase 2:** 1. The new module is the template for charts-and-dashboards: same preamble order (As of, Paths, Stack, 180-day line, precedence + neighbours, untested paragraph), sections with Why/Fix/Check. 2. README row goes alphabetically after esq:capacitor-ios; check-structure then reports 30 modules. 3. Gotcha: `routes/` paths also match esq:web-security, and `*Chart*` will match any ChartOfAccounts file; the match step's near-miss paths (stats.ts, Detail.tsx, charter.md) must stay unmatched by the chosen globs (`*Chart*` is case-sensitive, so charter.md is safe).

### Phase 2 — completed 2026-12-13

**Plan committed at:** 468f113

**Commits:** 0c3f5b4

**Verified:** 0c3f5b48ffb1d0ed2f01f495ecfab519241dba12
- `grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|household|maisonn|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' plugin/expertise/charts-and-dashboards.md`
- `plugin/bin/esq expertise match frontend/src/components/charts/RevenueChart.tsx frontend/src/features/dashboard/Overview.tsx frontend/src/pages/Dashboard.tsx frontend/src/components/Sparkline.tsx frontend/src/components/visits-chart.tsx frontend/src/lib/email.ts backend/src/services/stats.ts frontend/src/pages/Detail.tsx docs/charter.md`
- `d=$(mktemp -d) && printf '{"dependencies":{"recharts":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `grep -c 'esq:charts-and-dashboards' plugin/expertise/design-system.md plugin/expertise/visual-craft.md README.md`
- `./scripts/audit.sh`

**What got built:** plugin/expertise/charts-and-dashboards.md (the question picks the chart, a dashboard leads with its figure, comparison and period, colour carries identity never alone, every state drawn, read by touch, an equivalent for every chart) with its README row; design-system's charts bullet and visual-craft's hero-metric line now point to it.

**Verification:**
- (auto) grep for project identifiers, backlog IDs and decision slugs in charts-and-dashboards.md — no match, exit 1
- (auto) esq expertise match (9 paths) — esq:charts-and-dashboards lists exactly the first five (charts/RevenueChart.tsx, dashboard/Overview.tsx, pages/Dashboard.tsx, Sparkline.tsx, visits-chart.tsx), none of email.ts, stats.ts, Detail.tsx, charter.md; unread []
- (auto) SessionStart hook with recharts dependency — additionalContext names charts-and-dashboards.md
- (auto) SessionStart hook with react, express, tailwindcss, zod — additionalContext names neither charts-and-dashboards.md nor navigation-and-history.md (accessibility, design-system, forms-and-failures, visual-craft, web-security only)
- (auto) grep -c esq:charts-and-dashboards — design-system.md 1, visual-craft.md 1, README.md 1
- (auto) ./scripts/audit.sh — Clean, 7 checks (product): structure clean with 24 commands and 30 expertise modules, plugin validates 24 skills and 30 modules, conformance 9 scenarios / 23 clauses, product suites passed within 120 s; 28 s wall-clock

**Surprises / decisions made during execution:** - Sources checked 2026-12-13: FT Visual Vocabulary (github.com/Financial-Times/chart-doctor visual-vocabulary README: the nine relationships, columns must start at 0, pie segments hard to compare); Datawrapper chart types guide (bars for comparisons, horizontal bars on small screens, line as the default for time, small multiples, a 3% gap practically invisible in a pie); WCAG 2.2 Understanding 1.4.11 (3:1 for parts of graphics needed to understand them, e.g. lines and pie slices; exemption when the same information is in conforming text or a following table); W3C WAI Complex images tutorial (short plus long description, figure/figcaption, aria-describedby flattens structure); Okabe and Ito's Color Universal Design page (jfly.uni-koeln.de/color: hue names and authors only; the hex values are the widely published palette, cross-checked by one search). Datawrapper's guide gives no slice count or legend advice, so the two-or-three-part pie cap, six-series cap, direct labels, tap-to-read and 360 px simplification are stated as convention without a link.
- Rules no shipped project here has verified (named in the module's untested paragraph): the whole module is documented practice — chart-for-question choice, the dashboard lead figure, the colour-vision-safe palette with a second cue, partial-period marking, tap-to-read at 360 px and the table equivalent.
- The targeted steps 1-5 ran on the staged tree before the commit; the commit's tree equals the captured write-tree (0576e77), so the proof is attributed to 0c3f5b4. The audit ran on the committed HEAD.

**Backlog candidates:** None.

**For Phase 3:** Last phase: the unit is ready for /esq:review. Both modules (navigation-and-history, charts-and-dashboards) are in the README's ## Expertise and the audit counts 30 modules. Gotcha: `*Chart*` also matches files like ChartOfAccounts.ts (one extra read by section, accepted in the plan's Risks).

### Phase 2 — reverified 2026-12-14

**Reverified by:** ui-expertise-batch-fixes item 1

**Verified:** 20aed06834bfdf3bc205717756c2e0458863da91
- `./scripts/audit.sh`
