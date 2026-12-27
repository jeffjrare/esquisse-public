# Expertise modules

[← back to the README](../../README.md)

## Expertise

Besides its commands, esq ships **expertise modules**: generic, dated knowledge about a
domain where a first attempt is expensive to get wrong (store review, payments, a
Capacitor app's Android shell, accessibility). Nothing needs installing or configuring,
and you never name one: esq chooses them for you.

**How a module is chosen: the subject of the work first, then paths and stack as the
net.** When a command designs work (`/esq:grill`, `/esq:plan`, `/esq:ui`, and `/esq:work`
before a small change it makes on the spot), it reads the catalog with what each module
covers and picks the ones your request is about, in whatever language you wrote it. Ask
for a phone app on a project with nothing mobile yet, and the mobile and store modules are
read before the first question or the first phase, although no file of yours points at
them. Beside that choice, each module declares the paths it covers (`**Paths:**`) and the
npm packages that show a project uses its domain (`**Stack:**`), so a module your files or
your dependencies touch is read too, even when the request did not mention it. Each
command says in one line which modules it read and which it left aside.

**When it is read: at conception, at each phase, at review.** A grill or `/esq:ui` writes
its choice once in the brief, as an `**Expertise:**` line (`none` when nothing applies).
`/esq:plan` inherits that line rather than choosing again, and writes each module into the
`**Expertise:**` item of the phase it bears on, together with any module the work needs
that no path shows (`esq:store-review` for a phase that submits a build). `/esq:build` reads
what its phase names plus what its files touch, and `/esq:review` what the change touches or
its plan names. `/esq:ui` always reads the UI modules (`esq:visual-craft`,
`esq:motion-and-states`, `esq:accessibility`), since they are its whole domain, and
`/esq:review security` always reads `esq:web-security`, plus each security module your stack
or code shows. Ids written as `esq:<name>` in older plans still resolve.

**What it costs: nothing per session.** A command that designs work reads the described
catalog once (about 20 KB, some 5,000 tokens), then only the sections that bear on what it
is about to decide, from at most five modules and 32 KB of sections. A small fix done on the
spot reads at most two. A module nobody chose is never read, however large the catalog grows.

**Why modules are files, not skills.** A skill's description is paid in every session of
every project, and the skill listing is capped and already truncated: thirty modules
registered as skills would cost each session about 2,900 tokens and still leave the
choice to a line nobody sees. As plain files under `plugin/expertise/`, a module has no
slash command, costs nothing until a command reads it, and what was read is written down in
the brief, the plan and each report line.

**The CLI behind it.** `esq expertise match <path…>` answers which modules a set of paths
touches, each with its file; `esq expertise match --all` answers every module, with the
packages your root and tracked `package.json` files declare that match it (only dependency
names are read, never through `node_modules`), and `--all --describe` adds what each module
covers. `esq expertise outline <esq:name>…` answers the numbered sections of the modules
chosen, with their size and age, never their text. `esq expertise read <esq:name> [<id>…]`
answers the sections of one module by number (0 is its preamble: date, paths and
precedence), and the whole module when you name none.

**Each session hears about its own stack only.** When a session starts (and again after
`/clear` or a compaction), a hook reads the dependency names in those same `package.json`
files and adds one short note to the session: where the modules live, one line per module
the stack uses (`payments-stripe.md` for a project depending on `stripe`), and that
`esq expertise match --all --describe` lists the rest with what each covers. A project whose stack uses none, or that has no
`package.json`, gets the fixed pointer alone, and adding modules to the catalog leaves that
note unchanged. Only npm manifests are read today. When `docs/` holds at least three Markdown
files (20 KB) esq does not own and no esq decision registry, the note opens with one more line:
how many and how large, and that `/esq:advance` adopts them.

- **A project skill wins.** Where your project carries its own skill on the same topic
  and the two disagree, Claude follows the project's.
- **Facts are dated.** Each module opens with an `**As of:**` date and the paths it
  covers. When a run finds the date more than 180 days old, it says so in one line
  before relying on a deadline, and keeps going. An old or unreadable module never stops a run.
  `/esq:ui` inherits a fresh module's dated facts instead of searching the web for them again,
  and spends its searches only on what the modules leave open.

| Module | Covers |
|---|---|
| `esq:accessibility` | WCAG 2.2 AA in practice: one global focus outline, focus not obscured, dialogs that trap and restore focus, contrast as token pairs, 24×24 px targets (44 px, or 48 px when shipping Android), errors and live regions, reduced motion switched on rather than off, forced colours, `lang` |
| `esq:auth-sessions` | Sign-in and sessions: cookie flags and `__Host-`, CSRF by method and origin (login included), rotation on login and privilege change, server-side revocation and cached-session delay, better-auth defaults, one-time codes that die after five guesses, native OAuth with PKCE and verified ID tokens, bearer tokens whose algorithm and key are pinned, API keys hashed and scoped and self-registered OAuth clients held to consent, account deletion that ends sessions and grants |
| `esq:background-jobs` | Jobs that run twice, fail and restart without harm: idempotent handlers, job ids that dedupe enqueueing, bounded retries with exponential backoff and jitter, failed jobs someone sees, graceful shutdown, Redis `noeviction`, one schedule across instances |
| `esq:capacitor-android` | A Capacitor app's Android shell: build origins, `versionCode`, API levels, `cap sync` output, the WebView origin and its cookies, App Links, signing, backup rules, insets |
| `esq:capacitor-ios` | A Capacitor app's iOS target: toolchain and CI without a Mac, signing, lifecycle and session survival, push (APNs vs FCM), privacy manifests, export compliance |
| `esq:charts-and-dashboards` | Number screens read at first glance: the question picks the chart (sorted bars from zero, a line for a trend, a pie only for two or three parts) or a sentence or a table, direct labels and at most six series, a dashboard that leads with its one figure, its comparison and its period instead of the hero-metric template, series colours fixed across themes, colour-vision safe and never the only cue, loading, empty, partial-period and failed charts each drawn, values on tap at 360 px, and a text summary and data table for every chart |
| `esq:copy-and-claims` | The words a product says: each page's job and what it states first (home, pricing, about, feature), claims that are specific, true today and traceable, a reassurance made once on the page whose job it is instead of on every page, what the reader gets rather than what the business stresses, front-loaded headings and cut introductions, action labels, errors and empty states, one voice in each language, and the signs of text nobody wrote (threes, em dashes, hype words, formula headlines) |
| `esq:dates-and-timezones` | Instants and local days: UTC instants and dates stored as dates, `new Date('YYYY-MM-DD')` as UTC, the owner's zone as a required parameter, link-tolerant zone validation, DST gaps and overlaps, Temporal's support and fallback, tests pinning clock and zone |
| `esq:dependency-security` | Packages that cannot hurt you: an advisory read against the installed range and the function the app calls, same-day or routine decided by exposure and exploitation (a CI tool holding secrets counts), a committed lockfile and frozen installs, a minimum release age (pnpm, npm, Renovate, Dependabot cooldown), install scripts only from an allow-list, transitive fixes through the parent or a scoped override, typosquats, AI-invented names and abandoned packages refused |
| `esq:deploy-vps` | Deploying to a VPS with nothing dropped: pm2 cluster `reload` with `wait_ready` (or systemd in turn), closing the server on `SIGINT`/`SIGTERM`, nginx forwarded headers and one trusted hop, upstream keepalive, body size and timeouts, Cloudflare Full (strict), the visitor IP restored from `CF-Connecting-IP`, the origin firewalled, no cached authenticated page, idempotent Ansible with Vault, build → migrate → reload → check → rollback |
| `esq:credits-and-abuse` | What the product gives away without being paid: one-time grants under a unique constraint, referrals paid on a costly action, credits as a ledger of signed entries, refunds only for failures the server caused and capped, estimates that do no billable work, free allowances tied to something scarcer than an account, and free public publishing capped and kept unindexed until the account has a history |
| `esq:design-system` | Design tokens and the theme: semantic tokens over fixed shades, family roles, shadcn's `accent` and Tailwind 4's `@theme`, recorded exemptions, a theme known before first paint, twin token files, self-hosted fonts |
| `esq:forms-and-failures` | Forms and failure states: every request ends in something visible, double submits, input kept after a failure, unsaved changes, server field errors on their fields, paste never blocked, 16 px fields on phones, view state in the URL, loading/error/empty/offline states, option sorting |
| `esq:i18n-fr-en` | French/English for a Québec product: keys never literals, both locales in one commit with a parity check, the recipient's language in jobs and emails, Québec French and OQLF typography, `fr-CA` formats through `Intl`, plurals, Charter s. 52.1 |
| `esq:landing-seo` | A public site found, shared and fast: Core Web Vitals from field data with INP, images that reserve their space and a non-lazy hero, per-page title, description and absolute canonical, Open Graph's four tags and a 1200×630 card, staging kept out by `X-Robots-Tag` rather than `robots.txt`, a sitemap of canonical URLs, reciprocal `hreflang` with `x-default`, JSON-LD that matches the page, Astro's `<Image />` and `@astrojs/sitemap` |
| `esq:llm-features` | Features that call a paid model: one server-side gate holding the key, spend reserved at the worst case under one lock before the call, limits counting admitted attempts, one call in flight per tenant, SDK retries off for long generations, structured output validated again with server-side bounds for keywords the provider ignores, a cache-friendly prompt layout checked in `usage`, refusals and `max_tokens` stops as visible states, no model text kept by default, long calls behind a `202` and a polled draft, and prompt changes proved by one hand-run call, never by a test that spends money |
| `esq:mobile-security` | A Capacitor app on the device: no secret in the APK or IPA and only provider-restricted publishable keys, tokens in the Keychain or Keystore through a secure-storage plugin and cleared on first launch after a reinstall, deep links as untrusted input routed through an allow-list, tokens only over verified App Links and Universal Links, `allowNavigation` empty or exact with every other URL in the system browser, no cleartext or debuggable WebView in a release, pinning as a decision with a backup pin and an expiry, and a release artefact grepped for secrets |
| `esq:motion-and-states` | Motion and controls that answer: on a landing, feature or pricing page and in its hero, each claimed feature shown working as a short demonstration sequence of the real screen; whether a motion earns its place by how often it runs, durations by element as tokens, ease-out and never ease-in, nothing scaled from zero, transitions for what flips quickly, springs through `linear()`, the native primitives with dated support (`@starting-style`, view transitions, scroll-driven animations, Popover, anchor positioning, container queries, `:has()`), when a motion library earns its place, the component state matrix, safe areas, `dvh`/`svh`, the virtual keyboard, coarse pointers, bottom nav and sheets, haptics on the main action, sticky bars under 12% of the screen and no modal on load |
| `esq:navigation-and-history` | Navigation that keeps your place: Back lands on the same item at the same spot (router scroll restoration, the list served from cache so it has its height, an anchor on the item after a reload or a delete), focus on the new screen's heading and back on the opening link, each phone tab's own history and a re-tap to its root, platform Back that closes the topmost sheet first, a Capacitor `backButton` that exits only at the root, and redirects that never trap Back |
| `esq:observability` | Errors you can read and an app you know is up: the SDK initialised first, Bugsink as a self-hosted Sentry-compatible target, sourcemaps uploaded per release and never served, a deliberate production error as the check, `release` and `environment` set, `sendDefaultPii`/`dataCollection` and `beforeSend`, unhandled rejections reported before exit, a Capacitor app's web and native layers, a health endpoint with an outside uptime check, alerts someone reads |
| `esq:payments-stripe` | Stripe where a mistake costs money: signatures on the raw body, events handled once by id and in any order, test vs live secrets, granting on the webhook (async payments included), refunds and disputes, GST/HST and QST registration and what Stripe Tax does not watch |
| `esq:pwa-and-push` | A PWA that updates and push that keeps arriving: the waiting worker and an update prompt, `skipWaiting()` only from the user's reload, the worker script uncached and scoped where it lives, network-first HTML and no cached authenticated API, the install criteria, permission from a tap (iOS web push only from the Home Screen), one VAPID pair per environment and `userVisibleOnly`, tokens pruned on 404/410 or `UNREGISTERED`, FCM through HTTP v1 |
| `esq:prisma-postgres` | Schema changes and writes that lose nothing: expand then contract, `migrate dev` vs `deploy` (Prisma 7, with Prisma 8 noted), indexes on foreign keys and filters, `CREATE INDEX CONCURRENTLY` and `lock_timeout`, unique constraints over check-then-insert, short transactions and their timeout, isolation, pool size × instances |
| `esq:privacy-loi25` | Québec's Law 25 (P-39.1) and PIPEDA as engineering, never legal advice: a named person in charge, an assessment before a new system or a provider outside Québec, consent per purpose, private by default, retention then destruction or anonymisation, an incident register and notices, access and portability within 30 days |
| `esq:store-releases` | Play and App Store state kept straight: the owner decides when to cut, one version across stores from one commit, notes per store and listing language from that store's live version (Play's 500 characters per language tag, the App Store's 4000 per localization), never a submission over a pending review, managed publishing and manual release as approved-not-live, checks owed on a store-signed build |
| `esq:store-review` | What Google Play and App Store reviewers check, and the Console and App Store Connect forms that block a build or a review |
| `esq:testing-pitfalls` | Tests that earn their place: a failure a user would live or a protection, not already covered, same result on every machine, else no test, and a red one over a correct product is deleted before it is repaired; tests that can fail: break the code once to see red, assert what the caller observes, mocks only at boundaries you do not own and restored after each test, no shared state or order, a real PostgreSQL for queries and migrations, end-to-end waits on a state never a duration, flaky tests as findings, small reviewed snapshots |
| `esq:transactional-email` | Mail that reaches the inbox and links a scanner cannot spend: SPF, DKIM and DMARC aligned (RFC 9989), SPF under ten lookups, a sending subdomain with transactional apart from marketing, Gmail and Yahoo bulk-sender rules (one-click unsubscribe, spam rate under 0.3 %), bounce and complaint suppression, single-use hashed short-lived tokens confirmed by `POST`, a text part and dark-mode-safe HTML, CASL s. 6(6) |
| `esq:uploads-and-media` | Files the server decodes: the type from the bytes against an allow-list, only the loaders the product needs (sharp `block`/`unblock`), pixel and size limits before decoding, SVG never trusted or served inline, ffmpeg held to local files and allowed containers so a playlist named `.mp4` connects nowhere, decoding in a limited worker, patched decoders, user content on a separate domain with `nosniff`, per-account upload quotas |
| `esq:visual-craft` | The look of a screen: ambition set by what the screen is for (operate, persuade, read), a font pairing with a job each, one scale that stays zoomable, no fixed height on text, hierarchy by weight and colour, variable fonts, `oklch` ramps, tints through `color-mix(in oklab)` and tinted neutrals, one accent's budget, a designed dark theme, one way to separate surfaces, density and rhythm, the parts the browser draws (native controls, selection, caret, scrollbars, tabular numbers), one icon family, territories drawn from the product's domain and how to turn one into moves without pastiche, the generic "AI look" defaults as signs with their fixes, and the five whole looks a model reaches for when nobody chose, where references come from outside software, and dated reference products per app class as the convergent baseline |
| `esq:web-security` | The server trusts nothing from the client: the OWASP Top 10:2025, schema validation at the boundary, parameterised queries and NoSQL operators coerced away, authorization per object (IDOR), admin access on the handler rather than the path string, SSRF checked after resolution with one URL parse and bounded fetches (an AI agent's included), signed third-party webhooks, authenticated and capped WebSockets without log floods, CORS with credentials on exact origins, CSP, rate limits per account and IP and capped public listings, secrets out of the bundle and the logs |
