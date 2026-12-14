# Roadmap

<!-- Managed only by /esq:roadmap. Durable order/reasons change through plan or an explicit edit. -->
<!-- State is generated from backlog rows, plan logs and epic status on every run. -->
<!-- Latest derive: 2026-12-13 — default lens kept; 16 new rows placed: the mobile-autonomy slate (B-242..B-248) and B-233 rise behind B-197 because the owner runs esq only from the phone and just picked them; the UI slate (B-234..B-241) splits between Next and Later. Existing entries, edges and why-nows stand. -->

**Lens:** user and business value first (default) — 2026-12-06
**Tiers:** user:hi · security:med · legal:med · bug:med · checks:lo · ops:lo · debt:lo · internal:lo · deps:lo

**Objective:** useful features shipped quickly, fewer unnecessary interruptions, reliable verification and beautiful, thoughtful design. Spend tokens, tool turns and elapsed time in proportion to that value. The CLI owns deterministic structure; the model owns judgment. A guard must detect a defect, resolve a reference or protect a parsed format. Optional telemetry and research never gate delivery. Deployment remains outside ESQ's scope.

Order is positional unless a `needs:` edge is written. Existing confirmed priorities remain intact, including hi on conditional work. Backlog Rank records the active sequence, while priority-sorted backlog views still group by Pri; those views must not be read as the roadmap. No implementation is commissioned by a generated state alone.

## Now

### ai-features-expertise
**covers:** B-197
**why now:** the only open row a user of esq gets directly, asked for by the user (2026-10-23) and drawn from two real projects (events-tracker ai-import, assets-prospection smart-ai); batches 1–5 shipped the same way (ship-expertise-batch-2/3/4/5; batch 5 took the attack-log modules, leaving llm-features for this one), so it is a known-size, low-risk unit that lands whole
**state:** <!-- GENERATED --> not started — B-197 Open [hi] <!-- /GENERATED -->

### overnight-walk-runs-alone
**covers:** B-242, B-247
**why now:** the owner works only from the Claude mobile app and wants maximum autonomy: an unattended walk that parks for hours on a permission prompt delivers nothing, and a lock-screen notification per landed unit is what makes leaving it alone comfortable; both change the same preflight and notification lines of advance/autopilot/converge, so they land together
**unblocks:** phone-readme
**state:** <!-- GENERATED --> not started — B-242 Open [hi?]; B-247 Open [hi?] <!-- /GENERATED -->

### undo-a-landing
**covers:** B-243
**why now:** the control that makes autonomy affordable: every overnight landing is one command from undone, from a phone keyboard; "Decided for you" already carries an undo per decision but the landing itself has none
**unblocks:** phone-readme
**state:** <!-- GENERATED --> not started — B-243 Open [hi?] <!-- /GENERATED -->

## Next

### next-survives-clear
**covers:** B-233
**why now:** the owner clears between commands and loses the only state not in docs/, the printed → Next, then retypes or copies it on a phone; placed right after the autonomy pair because it cuts friction on every single command
**state:** <!-- GENERATED --> not started — B-233 Open [hi?] <!-- /GENERATED -->

### phone-reads-the-ask
**covers:** B-246
**why now:** a 🔴 or a plan to approve points at a file path the phone cannot open; small, and it serves every gate the two Now entries still raise
**state:** <!-- GENERATED --> not started — B-246 Open [hi?] <!-- /GENERATED -->

### steer-a-walk
**covers:** B-244
**why now:** amending a running walk today means interrupting it and throwing away the paid unit in flight; after the walk can run alone and be undone, steering it is the next control the owner reaches for
**state:** <!-- GENERATED --> not started — B-244 Open [hi?] <!-- /GENERATED -->

### phone-readme
**covers:** B-248
**why now:** documents the phone workflow once it exists, so a new mobile user's first overnight walk works; it cannot describe a permission preflight or an undo before they ship
**needs:** overnight-walk-runs-alone, undo-a-landing
**state:** <!-- GENERATED --> blocked — B-248 Open [hi?] <!-- /GENERATED -->

### delegate-once
**covers:** B-245
**why now:** fewer interruptions on every later run, but it needs a grill on which delegations are typical per hat and how a grant cites its basis (D-a-decision-authorizes-by-its-basis), so it follows the units esq can build straight away
**state:** <!-- GENERATED --> not started — B-245 Open [hi?] <!-- /GENERATED -->

### plan-fresh-eyes
**covers:** B-211
**why now:** protects the cost of every multi-phase build for users with no vendor gate on (Gemini off, Codex quota-bound); placed after the audit because it reopens D-codex-adversary-opt-in-input-only and needs a grill first
**state:** <!-- GENERATED --> not started — B-211 Open [hi?] <!-- /GENERATED -->

### test-seen-red
**covers:** B-213
**why now:** makes each ✅ PASS a build reports trustworthy for the user's own tests at one targeted run per task; a build rule change of known shape, after the two features because it improves rather than adds
**state:** <!-- GENERATED --> not started — B-213 Open [hi?] <!-- /GENERATED -->

### built-screen-matches-pick
**covers:** B-234, B-237
**why now:** closes the drift between the direction the owner picked and the screen that shipped, the cause of the redesign judged drab; both reuse ui/references/gate.mjs on built screens, so they land together after the build-trust items
**state:** <!-- GENERATED --> not started — B-234 Open [hi?]; B-237 Open [hi?] <!-- /GENERATED -->

### first-use-state
**covers:** B-238
**why now:** the first minute of every product esq builds; a known-shape rule added beside empty, loading and error in /esq:ui and build's ui reference
**state:** <!-- GENERATED --> not started — B-238 Open [hi?] <!-- /GENERATED -->

### repo-front-polish
**covers:** B-219, B-222, B-221
**why now:** the rest of a visitor's first view after the README (workshop files at the root, an anonymous author, no topics or release); small, but B-222 and B-221 hinge on the owner's own name and GitHub settings, so it follows the work esq can finish alone
**state:** <!-- GENERATED --> not started — B-219 Open [hi?]; B-222 Open [hi?]; B-221 Open [hi?] <!-- /GENERATED -->

### readme-session-capture
**covers:** B-223
**why now:** finishes the front door readme-front-door opened: a visitor sees one real session run plan to merge instead of reading about it; placed right after repo-front-polish because it shares its precondition on the owner's machine (asciinema+agg or VHS installed, a live Claude Code session) and is the second half of the same first view
**state:** <!-- GENERATED --> not started — B-223 Open [hi?] <!-- /GENERATED -->

### measured-cost-table
**covers:** B-218
**why now:** the one claim the popular skill sets cannot make with numbers, worth most once the README front door exists to carry it; needs a grill on which commands have a confirmed sample and how one machine's telemetry is labelled
**state:** <!-- GENERATED --> not started — B-218 Open [hi?] <!-- /GENERATED -->

### cli-module-split
**covers:** B-205
**why now:** internal debt, placed behind the feature because it protects every later CLI feature's cost: `plugin/lib/cli.mjs` is 7,288 lines with if-chain dispatch, so each change reads and risks the whole file; this unit's roadmap-refresh verb already had to keep its logic in a separate pure module to stay testable
**shrinks:** decision-trail, ledger-vault
**state:** <!-- GENERATED --> not started — B-205 Open [lo?] <!-- /GENERATED -->

### decision-trail
**covers:** B-212
**why now:** answers the architect's "why is it like this?" in seconds over a 6,000-line registry; a new CLI verb, so it follows the split that makes adding one cheaper
**state:** <!-- GENERATED --> not started — B-212 Open [hi?] <!-- /GENERATED -->

## Later

### directions-play-action
**covers:** B-236
**why now:** richer directions (success, slow, failure then retry) raise render cost per run; worth it after the built-screen gate proves the static directions are honoured
**state:** <!-- GENERATED --> not started — B-236 Open [hi?] <!-- /GENERATED -->

### phone-preview
**covers:** B-235
**why now:** a live app on the owner's phone by QR; useful, but it needs per-worktree ports and a reachable host, heavier than the UI items above
**state:** <!-- GENERATED --> not started — B-235 Open [hi?] <!-- /GENERATED -->

### ui-expertise-batch
**covers:** B-240, B-241
**why now:** two expertise modules of the known batch shape; placed behind the UI flow fixes because a module helps only the projects that touch navigation or charts
**state:** <!-- GENERATED --> not started — B-240 Open [hi?]; B-241 Open [hi?] <!-- /GENERATED -->

### ledger-vault
**covers:** B-214
**why now:** a read-only export with no parser change, useful once decision-trail has defined how references resolve; lower value than the queue above because the trail answers the same question from the terminal
**state:** <!-- GENERATED --> not started — B-214 Open [hi?] <!-- /GENERATED -->

### spec-english
**covers:** B-220
**why now:** polish for visitors, but a parsed-format change (`Vue d'ensemble` is read by name by the CLI and skills) that existing French specs must survive; the cost is out of proportion to the gain until a visitor actually trips on it
**state:** <!-- GENERATED --> not started — B-220 Open [hi?] <!-- /GENERATED -->

### autonomy-remainder
**covers:** B-169, epic:esq-decides-implementation-detail
**why now:** parked — specialist back-end guidance isn't needed yet: Tamialog (backend-api skill) and assets-prospection (data-model, database-safety, job-queue, security-rules) already cover back-end choices with their own skills; resume when a run asks or builds badly on something no project skill covers
**acceptance:** A real selected case proceeds without an implementation-detail question, with evidence of correct behavior and design quality; guidance stays on demand and within a stated cost bound.
**state:** <!-- GENERATED --> parked — B-169 Done [hi]; epic esq-decides-implementation-detail Active <!-- /GENERATED --> parked — specialist back-end guidance (the epic’s last unbuilt part) has no unmet need: observed projects’ own skills settle back-end choices, and the plugin already ships front-end/design guidance; resume when a run asks or builds badly on something no project skill covers. User confirmed 2026-10-20 (grill on B-169): no seen case yet, keep parked. B-197 (AI-features expertise) is the epic’s separately selected slice, in Now.

### background-acceptance
**covers:** B-085, B-087
**why now:** Conditional follow-up, not another implementation of the shipped collection protocol. Keep B-085 at its confirmed lo and defer its unproved savings and harness-registration claim: the 2026-09-08 owner choice explicitly left both open after shipping process cleanup.
**acceptance:** Only a concrete recurrence or relevant harness capability change earns new work; distinguish process teardown, delayed delivery and actual revival, retaining the original operational acceptance as unproved.
**state:** <!-- GENERATED --> planned — B-085 Planned [lo]; plan background-task-lifecycle missing; B-087 Planned [med] <!-- /GENERATED --> upstream completed four phases and left both operational acceptances open, unproved: no recurrence or harness change recorded. No active execution.

### conditional-lab
**covers:** B-094, B-133, B-095, B-118, B-047
**why now:** Select only for a current question: mutation overlays and promotion guidance are useful when extending journeys; wider coverage and interactive-model readings have no present delivery dependency. A generic fresh-project install -> change -> review -> land walkthrough can locate adoption friction when that goal is selected.
**acceptance:** Bound any paid run before spending; no reinstated lane, mandatory model assertion, outcome gate or whole-registry purchase merely to refresh evidence. Release audit alone never proves a user journey.
**state:** <!-- GENERATED --> not started — B-094 Open [lo?]; B-133 Open [lo?]; B-095 Open [lo?]; B-118 Open [med?]; B-047 Open [lo] <!-- /GENERATED --> Remaining B-133 gap is the point-of-use version/cost warning; no new live runs purchased.

### codex-option
**covers:** B-006
**why now:** A strategic confirmed hi, explicitly parked: cross-host use has not been selected as the next product goal. Revisit when it is; clearing all old backlog items is not a prerequisite, and the old adapter plan needs reassessment against the current single corpus.
**acceptance:** A selected cross-host use case and current capability contract justify the smallest useful port.
**state:** <!-- GENERATED --> parked — B-006 Planned [hi]; plan harness-port-adapter-layer missing <!-- /GENERATED --> parked — cross-host use not selected; resume when it is.

### sheets-option
**covers:** B-001
**why now:** Externally conditional integration follows product delivery until the partner workflow is selected. Do not research connector capabilities merely to keep this row warm.
**acceptance:** Revalidate both the need and connector capability at selection time; the historical missing-connector claim is not a current market finding.
**state:** <!-- GENERATED --> parked — B-001 Open [hi?] <!-- /GENERATED --> parked — partner workflow not selected; resume when the need is selected and connector capability is revalidated.

B-149 is Dropped in this public checkout: the historical briefs were intentionally omitted, so no local cleanup remains. This is not evidence that their findings were fixed; B-179 keeps the generic correction/disposition requirement.

The remaining ranked backlog work has no committed implementation position: B-158 (a demonstrated dead reference before a new guard), B-141 (concrete contradictory decisions), B-130 (a needed minor/major release), B-096 (a repeated observable failure). Each keeps its individual current scope and earns selection through that trigger; they are not one project or a guard campaign.

## Shipped
<!-- Implemented work, newest first, recent entries retained; this does not assert publication. Individual dispositions are in BACKLOG.md. -->
- 2026-12-13 · security-expertise — B-230, B-231 (done)
- 2026-12-10 · security-audit — B-210 (done)
- 2026-12-07 · readme-front-door — B-216, B-217, B-215 (done)
- 2026-10-20 · reread-cost — B-070 (done: Dropped, closing condition unproducible; reopen on a named re-read)
- 2026-09-30 · sigpipe-site-check — B-078 (done)
