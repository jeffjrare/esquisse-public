# Ship the fifth expertise batch: the attacks a live SaaS actually receives

**Epic:** esq-decides-implementation-detail

**Branch:** esq/ship-expertise-batch-5

**Origin:** main

**Reviewed at:** ffdb27ada5b761bce8e7e6f0ad92e4f56b680c46

## Context
A SaaS founder published the 28 attack attempts his product received, grouped as reconnaissance, accounts and sessions, payments and credits, SSRF, malicious media, and abuse. Mapped against the catalog, `esq:web-security`, `esq:auth-sessions` and `esq:payments-stripe` already cover basic SSRF, Stripe webhook signatures, server-computed prices, per-account rate limits, provider ID tokens and SQL parameterisation. Four families have no rule anywhere: abuse of what the product gives away (credits, rewards, refunds, free tier), untrusted media the server decodes (images, SVG, video through ffmpeg), access control bypassed by path variants, and the smaller gaps (NoSQL operator injection, URL parser confusion, an AI agent's fetches, third-party webhooks, WebSocket floods, one-time-code guessing, keys the product issues). The Cloudflare `security-audit` skill gives method (reconnaissance, coverage ledger, verification) and does not cover these families either. B-226 records the batch and precedes B-210, the whole-codebase audit mode, which will read these modules.

The attack log, as the user pasted it on 2026-12-07 (no URL; numbered as in the paste, attempts observed, not proven holes): 1 route mapping for admin panels, docs, config files and metrics · 2 path variants (`;.json`, uppercase, other prefixes) against admin access control · 3 self-registered OAuth clients and test API keys · 4 bulk download of public content · 5 tens of thousands of WebSocket connections with forged tokens, filling disk with logs · 6 crafted tokens against the profile endpoint · 7 NoSQL operators instead of a device-login code · 8 self-signed Apple identity tokens · 9 guessing email access codes · 10 guessing webhook tokens · 11 injection in URL ids (`' or '1'='1`, `{"$ne":null}`) · 12 IP rotation against rate limits · 13 forged payment webhooks · 14 invalid or invented prices at checkout · 15 repeated claims of welcome and referral credits · 16 failed runs that refund credit and the price-quote endpoint used as free compute · 17 disposable-account chains farming free credits · 18 internal addresses in file-download features · 19 video manifests disguised as `.mp4` making the thumbnail generator connect internally and map ports · 20 prompt injection asking the AI agent to import from disguised internal addresses · 21 tricky addresses (`../`, `\@`, `#`, `//`) · 22 attacker-hosted media to watch and answer server fetches · 23 crafted HEIF/AVIF crashing the image reader and the API · 24 SVG with nested XML inclusions and memory-address data · 25 format-mismatched images and decompression bombs · 26 AVI files with old codecs · 27 fake deploy notifications through a weakly signed webhook · 28 1,500 junk uploads and junk published as public tools on free hosting.

## Goal
A developer whose project hands out credits, decodes uploaded media, exposes admin routes, webhooks, WebSockets or an AI agent gets, from plan, build and review, the rules that stop each attack in the log, with a check they can run, before an attacker finds the hole.

## Done looks like
- Each of the 28 attacks in the log maps to a rule in a module, with mechanism, *why*, *fix* and *check*. The mapping is recorded in the execution log of the phase that adds it, and an attack no rule covers is named there with the reason.
- A plan or review touching `credits/`, a referral or reward handler, an upload or thumbnail handler, or a WebSocket or webhook handler loads the matching module from `esq expertise match`, with no configuration.
- A new session in a project depending on `sharp`, `multer` or `fluent-ffmpeg` names `uploads-and-media`. One depending on `ws` or `socket.io` names `web-security`. A project depending on none of these packages hears of no new module: uploads-and-media stays silent, and web-security is announced only as before, by its framework packages.
- `/esq:review`'s security pass asks about abuse of what the product gives away and about files the server decodes, even when no module path matched the change.
- One writer per fact: SSRF stays `esq:web-security`'s, money and Stripe events `esq:payments-stripe`'s, retention of a deleted account's identifiers `esq:privacy-loi25`'s, worker processes and retries `esq:background-jobs`'s, log content `esq:observability`'s for what the SDK sends. New rules point to these, never restate them. No module names a client project, a person or the post's author.

## Approaches considered
1. **Extend the two existing modules, add two new ones, and add two lines to review's security pass (chosen).** web-security and auth-sessions gain rules in their own domains. `uploads-and-media` and `credits-and-abuse` are new because neither domain has an owner and each has its own paths and packages. *Benefit:* zero code. The catalog, `check-plugin.sh`, `check-structure.sh` and the hook already validate, list and announce. *Limit:* credits code has no npm signal, so `credits-and-abuse` reaches a project only through its paths and review's generic line, never at session start.
2. **One `abuse-playbook` module holding the whole attack log.** It loses: it would restate SSRF, webhook and rate-limit rules that web-security and payments-stripe own, and its paths would have to match almost every backend file to reach the right phase. The log is evidence for rules, not a module.

## Recommendation
Approach 1, built as batch 4 was: one task per module, its README row in the same commit, then the attack-by-attack reading recorded in the execution log.
- **Owning component** (ARCHITECTURE § `plugin/expertise/<name>.md` + `plugin/lib/expertise.mjs`): the modules own the knowledge. No CLI, hook or check changes. A module the parsed format cannot express is a defect to fix in `plugin/lib/expertise.mjs`, not a reason to bend the format.
- **Each module keeps the "documented, not yet tested in a shipped project" paragraph**, and every check is something a developer sends to their own app in development: never against a deployed service.
- **web-security gains** (attack numbers from the log in brackets):
  - *Access control lives on the handler, not on the path string* [1, 2]: a middleware matching `/admin` by prefix or regex misses `/Admin`, `/admin;.json`, `//admin`, `/api/v1/admin` and a trailing slash when the router normalises differently (Express routing is case-insensitive by default, Next.js middleware runs on its `matcher` only). Fix: the check inside the route or the router mounted under it, deny by default; docs, metrics, health detail, `.env`, `.git` and source maps never public in production. Check: request each admin route with those variants signed out, all 401/404.
  - *NoSQL operator injection* [7, 11]: `{"$ne": null}` or `{"$gt": ""}` where a string belongs matches any document. Fix: the schema coerces to the scalar type; strip `$`-keys (`mongo-sanitize` or the ODM's `sanitizeFilter`). Check: send an operator object as the code and as an id.
  - *Parse a URL once, with the fetcher's parser, and compare the parsed host* [21]: `startsWith`, `includes` or a regex over the string is fooled by `\@`, `#`, `//`, `../` and userinfo. Folded into the SSRF section.
  - *A fetch of attacker-hosted content is bounded* [22]: timeout, maximum size, content type, redirects off. Folded into the SSRF section.
  - *An AI agent's tool call is user input* [20]: a URL the model proposes goes through the same SSRF guard; the agent's tools carry the user's permissions, never the server's.
  - *Third-party webhooks* [10, 27]: every incoming webhook (deploy, chat, Git host, another payment provider) verifies its signature over the raw body with a constant-time comparison and a timestamp tolerance; a secret in the URL is long, random and rotated. Stripe stays payments-stripe's.
  - *WebSockets and log floods* [5]: the upgrade is authenticated before it is accepted, connections are capped per IP and per account, and refused attempts are counted and sampled, never logged one line each.
  - *Public content in bulk* [4]: public listings are paginated with a server cap and rate-limited; ids are non-sequential where enumeration would reveal volume. Folded into Rate limits.
  - **Paths** add `admin/`, `*webhook*`, `*Webhook*`, `*socket*`, `*Socket*`, `webhooks/`, `webhook/`, `sockets/`, `agent/`, `agents/` (a file span like `*webhook*` matches only a file name, so a handler under `webhooks/` needs the directory span; a `*agent*` span would catch `userAgent`). **Stack** adds `ws`, `socket.io`, `@fastify/websocket`.
- **auth-sessions gains:**
  - *One-time codes* [9]: each code allows at most 5 attempts, then dies; single use; short expiry; compared in constant time; a new code invalidates the old. Rate limits stay web-security's.
  - *Bearer tokens* [6, 8]: a JWT's algorithm is pinned on verification (never `none`, never chosen by the token's header), the key comes from the issuer's JWKS by `kid`, and a refused token costs one cheap rejection.
  - *Keys and OAuth clients the product issues* [3]: hashed at rest, shown once, prefixed so secret scanners find them; a test key never touches live data; scopes are checked per request; a self-registered OAuth client gets no more than a user consents to.
- **New `uploads-and-media`** [18, 19, 23–26, 28] owns:
  - the type from the bytes (magic numbers), never the extension or the client's `Content-Type`, and an allow-list of formats;
  - pixel and size limits before decoding (sharp's `limitInputPixels`, conditional), decompression bombs;
  - SVG: never rasterised with entity or external-reference resolution, served with a CSP or converted, never inline from the user's domain;
  - ffmpeg: an allow-list of input formats and protocols (`-protocol_whitelist`, `-f`), HLS and concat demuxers refused for an upload, so a playlist disguised as `.mp4` cannot make the server connect anywhere;
  - decoding in a separate process with memory and time limits, so a crafted HEIF or AVIF kills a worker, not the API (queue mechanics are background-jobs');
  - decoders kept patched (libvips, libheif, ffmpeg), with old codecs left out of the build when the product needs none;
  - user content served from a separate domain, `X-Content-Type-Options: nosniff`, `Content-Disposition: attachment` for anything not an image the app rendered;
  - per-account upload quotas.
  - It points to web-security for import-from-URL (SSRF) and to background-jobs for the worker.
  - **Paths:** `uploads/`, `upload/`, `*upload*`, `*Upload*`, `media/`, `*thumbnail*`, `*Thumbnail*`, `*ffmpeg*`, `*transcode*`, `*Transcode*`. **Stack:** `sharp`, `multer`, `busboy`, `formidable`, `@fastify/multipart`, `fluent-ffmpeg`, `ffmpeg-static`, `@ffmpeg-installer/ffmpeg`, `jimp`, `gm`, `file-type`.
- **New `credits-and-abuse`** [15, 16, 17, 28] owns:
  - one-time grants (welcome, referral, promo) under a unique constraint on (account, reward), so two concurrent claims grant once; a referral pays when the referred account does something costly to fake;
  - credits as a ledger of signed entries, never a counter updated by read-then-write;
  - refund-on-failure only for a failure the server caused, capped per account and per period, and never for a run the user cancelled after the work was done;
  - a price-quote or estimate endpoint that does no billable work and is rate-limited;
  - free credits tied to something scarcer than an account (a verified, non-disposable email domain, a card, a device), and a deleted account's abuse marker kept as a hash, the retention of which is privacy-loi25's call;
  - what a free account may publish or host publicly: capped, and not listed or indexed until the account has a history.
  - It points to payments-stripe for anything paid with money and to web-security for rate limits.
  - **Paths:** `credits/`, `*credit*`, `*Credit*`, `*referral*`, `*Referral*`, `rewards/`, `*reward*`, `*Reward*`, `*refund*`, `*Refund*`, `*quota*`, `*Quota*`, `*ledger*`, `*Ledger*`, `*wallet*`, `*Wallet*`. No **Stack:** line: no package signals the domain.
- **Review's security pass** (`plugin/skills/review/SKILL.md`, the `**Security**` list) gains two bullets: abuse of what the product gives away (credits, rewards, refunds, free tier, quotas) and files the server decodes (images, SVG, video). Two lines on the review's existing path, read under the project skill `skill-authoring`; what the command takes and returns is unchanged, so the README row stays as is.
- **Sources, checked by build before it sets `**As of:**`** (at most 3 searches per fact that changes a rule): OWASP cheat sheets (File Upload, NoSQL Injection or Injection Prevention, WebSocket Security, JSON Web Token, Forgot Password / MFA for code attempts, SSRF Prevention's URL-parser section), RFC 8725 (JWT best practices), the sharp docs (`limitInputPixels`, blocking untrusted loaders), ffmpeg's protocol documentation (`protocol_whitelist`), Express's routing options (`caseSensitive`, `strict`), and Next.js middleware's `matcher`.
- Reference stack: Express 5, better-auth, Anthropic SDK behind one gate function (`/home/jeffgirard/.config/esq/stack.md`); remedies stay conditional so other stacks read them too.

## Phases

### Phase 1 — Closing the doors attackers try first: web-security and auth-sessions
- **Goal:** a project with admin routes, webhooks, WebSockets, an AI agent, one-time codes or keys it issues gets the rules that stop attacks 1–12, 20–22 and 27.
- **Files touched:** `plugin/expertise/web-security.md`, `plugin/expertise/auth-sessions.md`, `README.md`
- **Expertise:** `esq:web-security`, `esq:auth-sessions`, `esq:payments-stripe`, `esq:observability`. The last two are read so the new rules point to them.
- **Tasks:**
  - Task 1.1: extend web-security with path-variant access control, NoSQL operators, URL parsing, bounded fetches, AI-agent tool calls, third-party webhooks, WebSockets and log floods, bulk listing; its new Paths and Stack spans; its scope paragraph now gives `esq:payments-stripe` Stripe's webhook signatures only, since web-security owns every other provider's; its README row; `**As of:**` set to the check date.
  - Task 1.2: extend auth-sessions with one-time codes, pinned JWT verification, and keys and OAuth clients the product issues; its README row; `**As of:**` set to the check date. Then record in the execution log, attack by attack (1–12, 20–22, 27, numbered as in `## Context`), the module and rule heading that covers it, and the sources with their dates. A covering rule, existing or new, that lacks one of mechanism, *why*, *fix* or *check* gets the missing part in this phase's commit of its module.
- **Verification:**
  - `(auto)` `git grep -niE 'tamialog|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/web-security.md plugin/expertise/auth-sessions.md` — no match (exit 1).
  - `(auto)` `plugin/bin/esq expertise match backend/src/core/middleware/admin.ts backend/src/app/webhooks/deploy.ts backend/src/realtime/socketServer.ts backend/src/app/agent/importFile.ts frontend/src/hooks/useUserAgent.ts` — web-security lists the first four paths and not `useUserAgent.ts`; `unread` is empty.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"ws":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names `web-security.md` and no other module.
  - `(auto)` `scripts/check-plugin.sh plugin` — exits 0 and reports 24 skills and 23 expertise modules (25 after Phase 2), each description within 460 characters.

### Phase 2 — What the product gives away and what it decodes: two new modules and review's pass
- **Goal:** a project that hands out credits or decodes uploaded media gets the rules that stop attacks 13–19, 23–26 and 28, review asks about both even when no path matched, and the unit passes the audit.
- **Files touched:** `plugin/expertise/uploads-and-media.md` (new), `plugin/expertise/credits-and-abuse.md` (new), `plugin/expertise/payments-stripe.md`, `plugin/skills/review/SKILL.md`, `README.md`
- **Expertise:** `esq:web-security`, `esq:payments-stripe`, `esq:background-jobs`, `esq:privacy-loi25`. Each is read so the new modules point to it instead of restating it.
- **Tasks:**
  - Task 2.1: add `uploads-and-media` (Recommendation's ownership, paths, stack and sources); `backend/src/app/uploads/thumbnail.ts` must match; its README row.
  - Task 2.2: add `credits-and-abuse`; `backend/src/app/credits/claimReferral.ts` and `backend/src/app/billing/refundFailedRun.ts` must match; in the same commit, a one-line pointer in payments-stripe's scope paragraph to credits-and-abuse for credits and free grants, and a *check* for its server-computed amount rule (a development request with a tampered price creates a Session at the server's amount) [14]; its README row.
  - Task 2.3: add review's two security bullets (abuse of what the product gives away; files the server decodes), each naming its module. Then record in the execution log, attack by attack (13–19, 23–26, 28, numbered as in `## Context`), the module and rule heading that covers it, and the sources with their dates, completing any covering rule that lacks one of its four parts as in Phase 1.
- **Verification:**
  - `(auto)` `git grep -niE 'tamialog|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/uploads-and-media.md plugin/expertise/credits-and-abuse.md` — no match (exit 1).
  - `(auto)` `plugin/bin/esq expertise match backend/src/app/uploads/thumbnail.ts backend/src/app/credits/claimReferral.ts backend/src/app/billing/refundFailedRun.ts backend/src/auth/credentials.ts frontend/src/components/ImageCard.tsx` — uploads-and-media lists `thumbnail.ts`, credits-and-abuse lists `claimReferral.ts` and `refundFailedRun.ts`, neither lists `credentials.ts` or `ImageCard.tsx`; `unread` is empty.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"sharp":"1","fluent-ffmpeg":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names `uploads-and-media.md` and no other module.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","next":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names neither `uploads-and-media.md` nor `credits-and-abuse.md`: no new span catches a common unrelated stack.
  - `(auto)` `./scripts/audit.sh` — PASS: plugin and structure (24 skills, 25 expertise modules, each in the README's `## Expertise`), the product suites and conformance.

## Rollout
- `(user)` Publish the release with `./scripts/update.sh`, then confirm that a new session in a project depending on `sharp` opens with the esq expertise line naming uploads-and-media.

## Risks
- **Pre-mortem: credits-and-abuse never reaches the code that needs it.** Credit logic often lives in a file named for the product (`runs.ts`, `generate.ts`), which no span matches, and no package announces the domain. Review's new generic bullet is the answer: it asks about giveaways on every change and names the module to read.
- **Paths that catch too much.** `*upload*` and `*socket*` are broad. The match checks include a near-miss path for each new module (`credentials.ts`, `ImageCard.tsx`, `useUserAgent.ts`); a module loaded on a near miss costs one read, not a wrong rule.
- **Fast-aging facts:** sharp's defaults, ffmpeg's protocol options, Next.js's middleware model. Each carries its source and date, and the 180-day line applies.
- **A feature flagged as a hole.** Public downloads, self-registered OAuth clients and free hosting are often intended. Each rule names the permission or resource budget the attack exceeds, never the feature itself, and the log is read as attempts observed, not as proven vulnerabilities.
- **Offensive detail.** Rules describe the defence and a check run against one's own development server; no module carries a working exploit payload beyond the minimal probe string (`{"$ne":null}`, `/admin;.json`).

## Open questions
None: scope and order were set by the user on 2026-12-07 (expertise batch before B-210).

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-07

**Plan committed at:** 7277437

**Commits:** a8cb1b8, 61b079c

**Verified:** 61b079cc7352718e7bcd5d7173094a849786ae72
- `git grep -niE 'tamialog|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/web-security.md plugin/expertise/auth-sessions.md`
- `plugin/bin/esq expertise match backend/src/core/middleware/admin.ts backend/src/app/webhooks/deploy.ts backend/src/realtime/socketServer.ts backend/src/app/agent/importFile.ts frontend/src/hooks/useUserAgent.ts`
- `d=$(mktemp -d) && printf '{"dependencies":{"ws":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `scripts/check-plugin.sh plugin`

**What got built:** web-security gains admin access on the handler, NoSQL operators, one URL parse, bounded and AI-agent fetches, third-party webhooks, WebSockets and log floods, and capped public listings, with new Paths and Stack spans; auth-sessions gains one-time codes, pinned JWT verification, and issued API keys and OAuth clients. Both README rows updated, both As of 2026-12-07.

**Verification:**
- (auto) git grep (project/person/ID names) over both modules — no match, exit 1
- (auto) esq expertise match — web-security lists admin.ts, webhooks/deploy.ts, socketServer.ts, agent/importFile.ts, not useUserAgent.ts; payments-stripe also matches webhooks/deploy.ts via its existing webhooks/ span; unread []
- (auto) session-expertise with ws only — additionalContext names web-security.md and no other module
- (auto) scripts/check-plugin.sh plugin — exit 0, 24 skills and 23 expertise modules validate (descriptions 438 and 418 chars)
- Attack map 1 route mapping → web-security § Admin routes and what is public (docs, metrics, .env, .git, source maps not public)
- Attack map 2 path variants → web-security § Admin routes and what is public (access control on the handler)
- Attack map 3 self-registered OAuth clients and test keys → auth-sessions § Keys and OAuth clients the product issues (both rules)
- Attack map 4 bulk download → web-security § Rate limits (public listing page cap)
- Attack map 5 WebSocket floods and disk-filling logs → web-security § WebSockets and log floods (both rules)
- Attack map 6 crafted tokens at the profile endpoint → auth-sessions § Native OAuth and tokens (pinned algorithm and key)
- Attack map 7 NoSQL operators as device-login code → web-security § Input and queries (scalar coercion)
- Attack map 8 self-signed Apple identity tokens → auth-sessions § Native OAuth and tokens (ID token verification; existing rule completed with Fix and Check)
- Attack map 9 guessing email codes → auth-sessions § One-time codes
- Attack map 10 guessing webhook tokens → web-security § Incoming webhooks from other providers (secret in URL ≥128 bits, cheap 401)
- Attack map 11 injection in URL ids → web-security § Input and queries (parameterised queries, existing; scalar coercion, new)
- Attack map 12 IP rotation against rate limits → web-security § Rate limits (existing rule, keyed on account as well as IP; complete)
- Attack map 20 prompt-injected internal import → web-security § Outbound requests (AI agent tool call is user input)
- Attack map 21 tricky addresses → web-security § Outbound requests (parse once, compare parsed host)
- Attack map 22 attacker-hosted media watching fetches → web-security § Outbound requests (bounded fetch)
- Attack map 27 fake deploy notifications → web-security § Incoming webhooks from other providers
- Sources checked 2026-12-07: Express 5 application settings (case sensitive / strict routing default undefined = off); Next.js proxy.js (middleware renamed proxy in v16, runs on matcher only, authorize inside each Server Function); OWASP WebSocket Security, NoSQL Security, Multifactor Authentication cheat sheets; RFC 8725; sharp constructor (limitInputPixels default 268402689, for Phase 2)

**Surprises / decisions made during execution:** - Next.js 16 renamed middleware to proxy; the admin rule names both, and cites Next.js's own advice to authorize inside each route and Server Function.
- The OWASP MFA cheat sheet gives no attempt count; the 5-attempt cap is the plan's figure, stated as a rule, not as OWASP's.
- The existing ID-token rule lacked Fix and Check; both added in the auth-sessions commit, as the task required.
- Express app settings list both routing defaults as undefined (off), so the case-insensitive and trailing-slash claim holds.

**Backlog candidates:** None.

**For Phase 2:** 1. web-security now owns every non-Stripe webhook and the bounded-fetch rule (§ Outbound requests); uploads-and-media should point there for import-from-URL and attacker-hosted media, not restate it. 2. payments-stripe's webhooks/ span also matches webhook handlers, so Phase 2's payments-stripe scope edit should say Stripe only. 3. sharp limitInputPixels default is 268402689 (0x3FFF²), unlimited defaults false, failOn 'warning' kept for untrusted input (sharp constructor docs, checked 2026-12-07).

### Phase 2 — completed 2026-12-07

**Plan committed at:** f778c23

**Commits:** 6564ad7, 38cde08, 98ee9b9

**Verified:** 98ee9b979ee9bfb563be79e948628d1c0ad84ba9
- `git grep -niE 'tamialog|events-tracker|goprosperia|prospection|synergie|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' -- plugin/expertise/uploads-and-media.md plugin/expertise/credits-and-abuse.md`
- `plugin/bin/esq expertise match backend/src/app/uploads/thumbnail.ts backend/src/app/credits/claimReferral.ts backend/src/app/billing/refundFailedRun.ts backend/src/auth/credentials.ts frontend/src/components/ImageCard.tsx`
- `d=$(mktemp -d) && printf '{"dependencies":{"sharp":"1","fluent-ffmpeg":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","next":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `./scripts/audit.sh`

**What got built:** Two new expertise modules, uploads-and-media (type from bytes, loader allow-list, limits before decoding, SVG, ffmpeg held to local files and allowed containers, isolated decoding, patched decoders, separate-domain serving, upload quotas) and credits-and-abuse (one-time grants, referrals, ledger, refunds on failure, estimates, free tiers, free public publishing); payments-stripe points to both scopes and gains a check for its server-computed amount; review's security pass asks about giveaways and decoded files, naming each module.

**Verification:**
- (auto) git grep (project/person/ID names) over both new modules — no match, exit 1
- (auto) esq expertise match — uploads-and-media lists thumbnail.ts; credits-and-abuse lists claimReferral.ts and refundFailedRun.ts; neither lists credentials.ts or ImageCard.tsx (payments-stripe also matches refundFailedRun.ts via billing/); unread []
- (auto) session-expertise with sharp + fluent-ffmpeg — additionalContext names uploads-and-media.md and no other module
- (auto) session-expertise with react/next/express/tailwindcss/zod — names accessibility, design-system, forms-and-failures, visual-craft, web-security; neither new module
- (auto) ./scripts/audit.sh — Clean, 7 checks: structure (24 commands, 25 expertise modules, README coverage), package (24 skills, 25 modules), conformance, product suites within 120 s; exit 0, about 1 min
- Attack map 13 forged payment webhooks → payments-stripe § Webhooks (signature on the raw body; complete)
- Attack map 14 invalid or invented prices → payments-stripe § Checkout, PaymentIntents and what gets granted (amount computed on the server; Check added this phase)
- Attack map 15 repeated welcome and referral claims → credits-and-abuse § One-time grants are granted once (unique constraint; referral on a costly action)
- Attack map 16 refunds on failed runs and quote endpoint as free compute → credits-and-abuse § Refunds for failures the server caused, § Estimates cost nothing
- Attack map 17 disposable-account chains → credits-and-abuse § Free tiers tied to something scarcer than an account, and the referral rule
- Attack map 18 internal addresses in file downloads → web-security § Outbound requests to a URL a user gave (SSRF; uploads-and-media points there)
- Attack map 19 HLS manifests disguised as .mp4 → uploads-and-media § Video through ffmpeg
- Attack map 23 crafted HEIF/AVIF crashing the reader and API → uploads-and-media § Limits before decoding, § Decoding apart from the API
- Attack map 24 SVG with nested XML inclusions → uploads-and-media § SVG
- Attack map 25 format-mismatched images and decompression bombs → uploads-and-media § What the file is, § Limits before decoding
- Attack map 26 AVI with old codecs → uploads-and-media § What the file is (only the loaders the product needs), § Decoding apart from the API (patched decoders)
- Attack map 28 junk uploads and junk published as public tools → uploads-and-media § How much an account may upload, credits-and-abuse § Free tiers (public publishing capped and unindexed)
- Sources checked 2026-12-07: OWASP File Upload cheat sheet (magic bytes not sufficient alone, rewriting, separate host); sharp constructor (limitInputPixels 268402689, failOn warning for untrusted input, unlimited false) and utilities (block/unblock since 0.32.4, VIPS_BLOCK_UNTRUSTED); ffmpeg protocols (protocol_whitelist, all allowed by default) and formats (format_whitelist, hls allowed_extensions, concat safe=1)

**Surprises / decisions made during execution:** - credits-and-abuse cites no external source: no single reference owns the domain, and its preamble says so instead of inventing one.
- OWASP's File Upload cheat sheet calls magic-number checks insufficient alone; the type rule therefore also requires the decoder to agree under limits, and an allow-list of loaders (sharp block/unblock, ImageMagick policy, ffmpeg format_whitelist).
- payments-stripe's scope paragraph also now says its webhook rules are Stripe's only (Phase 1's hand-off); its As of stays 2026-10-26 since no Stripe source was re-checked.

**Backlog candidates:** None.

**For Phase 3:** Last phase: the unit is ready for /esq:review.
