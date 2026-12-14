<!-- loaded-at: Load `${CLAUDE_SKILL_DIR}/references/decisions-and-backlog.md` **before any row is filed** -->
<!-- loaded-at: you load `${CLAUDE_SKILL_DIR}/references/decisions-and-backlog.md` for the entry's shape -->
<!-- loaded-at: Load `${CLAUDE_SKILL_DIR}/references/decisions-and-backlog.md` and look -->
## Capture backlog candidates

**This step runs before the execution-log entry is appended** — step 2 of `/esq:build`'s "Append to execution log". Look at the `backlogCandidates` list of the payload drafted there, not at the entry, which is not written yet.

**If it says "None.": file nothing, commit nothing, and return to step 3 — the unit re-read.** The closing step below reads `docs/BACKLOG.md` itself on the one phase it applies to.

**Otherwise**, append each candidate to `docs/BACKLOG.md` so it isn't lost (schema and template live in `/esq:backlog`):

<!-- id-allocation:start -->
**Allocate IDs through the CLI:** `esq backlog add` writes a row; `esq backlog reserve-id` supplies an ID when this command writes the row. The CLI uses this worktree's reserved block, reserves one under the shared lock when needed, and never borrows main's `1-999` for a linked worktree.

Report a refusal and its recovery action; never calculate an ID from the ledger or bypass block limits. IDs are permanent: never renumber or reuse them.
<!-- id-allocation:end -->

1. If `docs/BACKLOG.md` doesn't exist, create it from the template. **Read its `| B-NNN |` table rows once here** — the rows carry every field this step and the closing step below need (ID, Status, Source, Epic); the per-item detail sections are the bulk of the file and neither step reads them — the closing step below reuses this same read rather than opening the file a second time.
2. For each candidate, dedup against existing rows by summary, then file it in one call:
   `esq backlog add --type "<type emoji + word>" --concern <user|security|legal|checks|deps|ops|internal> --layer <app|infra> --summary "<one-phrase summary>" --source "<source>"` — the concern is what the row is about (`user`: a user sees, gets or hits it); `--layer app` is the product its users run, `infra` is hosting, CI, environment, release and install. The
   source classified now, from evidence: `observed: <slug> Phase N` only when the finding is outside the
   promised work and this unit neither introduced nor aggravated it — it fails the same way on the unit's
   origin, nothing the unit changed (a caller, data, configuration, an interface) reaches or worsens it,
   and nothing the unit promised covers it; an untouched file or a pre-existing failure alone is not
   enough. `build: <slug> Phase N` otherwise.

   (Add a detail section only for anything needing more than its summary.)
3. Everything build captures is Status `Open` — build never assigns priority or `Needs-decision`; that's the user's call at triage.
4. Commit alone, and before the execution-log entry exists: `git add docs/BACKLOG.md && git commit -m "backlog: capture candidates from phase N (<slug>)"`.

This is additive and out-of-scope by construction — never turn a backlog candidate into code in this phase.

**Out of scope means outside the shipping *unit*, though, not outside this phase.** A 🐛 or ⚠️ in code this unit wrote never reached this step: `/esq:build`'s "A defect against this unit is not a backlog candidate" sends it to the task's own commit or to a `blockedBy` pause. What reaches it is classified by the source you file it under, and `esq plan append-log`'s gate reads nothing else: a `build:` 🐛/⚠️ blocks the phase's `completed` entry until it is fixed and closed, an `observed:` row never does. Pick the verb from the evidence above, never from which one lets the entry through — an `observed:` row that turns out to be the unit's own regression, an aggravation it caused, or a fix it promised is the one failure this classification must not produce.

A detail section is a heading and prose (`What` / `Why it matters` / `Notes`) — **no field lines**. `Date`, `Type`, `Pri`, `Source`, `Status`, `Epic` and `Version` live in the table row and nowhere else; a second copy drifts the moment someone closes the item. Same rule in every command that touches the backlog.

## Write decisions to DECISIONS.md

After the execution-log commit — step 6 of `/esq:build`'s "Append to execution log" — scan the **"Surprises / decisions made during execution"** list you just wrote.

**What qualifies as a registry decision:** a deliberate choice between alternatives that later work could break or re-litigate it without knowing — a contract or data shape others read, a pattern the codebase will repeat, a trust boundary, a product or business rule, a dependency. A local implementation call — a helper's name, a loop's shape, a fixture — does NOT qualify: the execution log's Surprises already record it, and a registry entry would cost a search, about 600 output tokens and a commit to say it again. A pure surprise with no real choice does not qualify either. Most phases record none.

**If there are qualifying decisions:**

1. **Keep the lookup relevant.** Search existing decision headings/index for this choice and open only matching entries. Do not count, scan or migrate unrelated historical metadata as part of shipping the phase; that cleanup is not its deliverable.
2. **Write every qualifying decision in one call** — an array of entries, one object each:

```bash
esq decisions add - <<'EOF'
[{"slug":"<3–5 lowercase words from the title, hyphen-joined, no D- prefix>","title":"<Title>","scope":"<arch|prod|func|ux|infra|deps>","topic":"<free-form domain tag — e.g. auth, checkout>","fondement":"<optional — see below>","context":"<why it was needed — 1-2 sentences>","decision":"<what was decided — 1 sentence; it is also the index row's cell>","reason":"<the key tradeoff or reason — 2-3 sentences>","tradeoff":"<what was gained, what was accepted as cost>","consequences":"<what it implies for future work — 1-2 sentences>","alternatives":"<other options and why they were not chosen>"}]
EOF
```

The CLI creates `docs/DECISIONS.md` from the standard header when it is missing, refuses a slug already taken (naming the existing entry's title: if it records this decision, write nothing; otherwise pick another slug), places the index row where the table's own order puts it, appends the entry, and prints the IDs it wrote. Numbered `D-NNN` entries predating the slug convention stay exactly as they are. The quoted heredoc keeps apostrophes in the text safe. Never place a row or an entry by hand: a refused payload leaves the file byte-identical, so fix the payload and call again.

**Fondement — what the authority rests on, never what was done.** Write `mandate — <the clause>` when the plan, `CLAUDE.md` or the accepted frame already delegated this choice — a worker records its own technical calls this way without asking anyone — and `user — <where and when>` for a change to an explicit constraint, a promised capability or a major commitment. **The citation after the em dash is the field:** a form with nothing behind it authorizes nothing, and neither do `Statut: Active`, the entry's date, or when its commit landed. Write no field at all when the entry only records an outcome. It is optional and purely additive — never backfill an existing entry, add no migration, and every consumer keeps reading an entry that carries none: the three states are `mandate`, `user` and absent.

5. Commit separately: `git add docs/DECISIONS.md && git commit -m "decisions: log decisions from phase N (<slug>)"`

**Scope values:** `arch` (architecture/patterns/stack), `prod` (product/features/priorities), `func` (functional behavior/business rules), `ux` (UX/design/interactions), `infra` (deployment/CI/CD), `deps` (libraries/versions)

**If there are no qualifying decisions** (only surprises, or the entry says "None"): skip this step entirely.

## Close the items this plan delivered

**Only on the plan's last phase, and only once it completed** (skip entirely on earlier phases, and on a paused or failed phase — nothing is closeable until the work is actually done).

`/esq:plan` marks the backlog items a plan picks up as `Planned` and stamps ` · Planned by <slug>` into their `Source`. Close the ones this plan actually delivered — yourself, from your own evidence, because you are the command holding it:

1. Work from the `docs/BACKLOG.md` content the capture step above already read — including the rows it just appended. Read the file here **only** if that step was skipped (no candidates) or the file didn't exist. Find every row not `Done`/`Dropped` whose `Source` names this plan's slug (`Planned by <slug>`). None → skip this step silently.
2. For each, compare its promised outcome — its `Summary` and the part of `## Done looks like` it maps to — with what this plan's execution log shows was built **and** verified:
   - **Delivered and verified** by an `(auto)` step, or by a `(manual)` step the user confirmed → close it: `esq backlog set-status <B-NNN> Done --by <slug> --resolution "<the outcome, and the commit or step that proves it>"`. Stage every close together and commit once: `git add docs/BACKLOG.md && git commit -m "backlog: close <ids> delivered by <slug>"`.
   - **Partly delivered** (a part built and verified, a part not) → split it, never ask: `esq backlog add --type <its type> --concern <its concern> --layer <its layer> --summary "<what is still missing> (remainder of <B-NNN>)" --source "remainder: <slug> · of <B-NNN>"` — the original's values when valid; a legacy parent with a blank concern or layer, or a drifted type (`⚡ perf`), is classified and its type normalized here, from the evidence you hold, then close the original `Done` with `--resolution "<what was delivered and its proof>; remainder → <new id>"`, staged with the other closes. Partial completion is not completion, and the remainder row says so.
   - **Verified only by a manual step still unconfirmed** → leave it as it stands and report one zone-3 line naming what is missing.
   - Never drop a row here, and never close one to make a later gate pass.

A row you left open is never a request to the user: it is a fact in zone 3. Whether a remainder is still wanted is the user's triage in the backlog, whenever they choose. An unclosed row costs far less than a wrongly-closed one. A row the plan's run-set verdict left unmet is not such a decision: record the verdict (an arm that stopped before the point its target observes reads *not observed*, never missed), its one-line reason and any named next lever as a zone-3 fact and in the log's handoff, and never write a user disposition for it — land disposes of it (`D-a-measurement-verdict-is-settled-under-mandate`).
