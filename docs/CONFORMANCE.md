# Behavioral conformance contract

This is the external referent for changing how esquisse is packaged or executed, and it is
deliberately narrow: **the shapes a skill writes and a conserved reader parses.** A section heading,
a header field, a path form, a table row, a glyph. `scripts/check-conformance.sh` evaluates the skill
package against it.

**Why these and not the rules.** The `node --test` suites prove the CLI *reads* each shape; nothing
else proves a skill template still *writes* it. Reword a template and `parsePlan`, `esq branch check`,
`esq merge land`, `briefPlan` or the backlog parser silently find nothing — no error, no finding, just
a reader that returns empty forever. That is the one defect class a lexical check catches and a test
cannot, and it is the only one this document is for.

**What is not here.** Clauses that pinned a rule's phrasing, an explanation, a recommendation or the
order two sentences appear in. The document carried 38 scenarios and 359 such clauses on 2026-09-22
and 19 scenarios and 174 after a first cut; both figures described a check that failed a correct
rewrite, which makes it an editor rather than a contract. Those rules are still rules — they live in
the skills as instructions, and in `docs/AUDIT.md`'s reading pass, which is where a human judges
whether a paragraph still says what it should. **Do not re-add one here under another name**, and do
not keep a list of what was removed.

## Scenario P-02 — the plan file four readers parse

`/esq:plan`'s template writes these tokens, and these read them:

| Token | Parsed by |
|---|---|
| `## Execution log` | `parsePlan` finds the log span by it; `esq plan append-log` appends under it |
| `**Branch:**` | `headerField`, then `esq branch check` (the shipping unit) and `esq merge land` (the source ref) |
| `**Origin:**` | `esq merge land` — the landing **destination**. A plan missing it is refused rather than repaired, so losing the line from the template loses every landing. |
| `## Rollout` | `esq branch check` collects its bullets into `unit.rollout`, which `/esq:land` runs after the merge up to the first `(user)` step. Renamed in the template, every deployment step silently disappears from the landing report. |
| `## Capability inventory` | `esq branch check` and `esq review scope` read it: a module the unit deleted or orphaned is covered only when its repo-relative path appears in this section, and `/esq:land` refuses on `removed.uncovered`. Renamed in the template, every replacing plan's inventory goes unread and every landing that deletes a module refuses. |
| `**Files touched:**` | `esq plan probe` reads a phase's touched paths from the inline-code spans of this item and its nested bullets, and maps every path `/esq:plan`'s removal probe pipes in onto them. Renamed in the template, every path reads `unassigned`, and the probe stops telling a missed reference from a planned one. |

**The token, not the sentence around it.** A placeholder explaining which branch belongs in the field
is prose: reword it freely. On a written header, a ` — <comment>` after the ref is read as a comment and the
ref before it is the value. What may not change is the field marker the parser matches.

## Scenario U-01 — the execution-log entry the classifier reads by glyph

`/esq:build`'s paused template writes `### Phase N — ⏸ …`. `parsePlan` matches
`^### Phase (\d+) — (completed|⏸)` and **classifies on the glyph, never on the clause after it** —
which is why there are two clauses today (`awaiting manual verification`, `blocked on an open
same-unit defect`), why every consumer routes on `status: 'paused'` instead of either literal, and why
a third would need no parser change. One clause here, on the glyph, for the same reason: pinning both
sentences would freeze exactly what that design left free.

## Scenario P-03 — the corrective-brief name `esq brief plan` resolves by

Both finders write `docs/plans/<YYYY-MM-DD>-<slug>-fixes.brief.md`. The parsed part is the
`-fixes.brief.md` suffix: `CORRECTIVE_BRIEF` matches it, `briefPlan` resolves the plan a brief
corrects by the slug before it, and `esq brief pending` finds unconsumed briefs the same way. A brief
named some other way resolves to nothing, silently.

## Scenario P-04 — the backlog row the table parser reads

`/esq:backlog`'s quick-add writes `| B-NNN | <today> | …`. `backlogTable` reads the ID column first
and every consumer filters on the `Status` cell; a row that does not start this way is invisible to
the whole set.

## Scenario P-05 — the Shipped line and the derive subject `esq state` counts from

`/esq:roadmap` writes Shipped entries as `- <today> · <slug> — …` and commits Mode A under the
subject `roadmap: derive …`. `roadmapState` keys each `## Shipped` line on its `date · slug`, finds
the newest commit whose subject opens with `roadmap: derive`, and answers `roadmap.shipped.sinceDerive`
from that commit's copy of the file. Rename either and the refresh notice silently falls back to the
whole retained tail, nagging after every derive (B-191).

## Scenario P-06 — the lens line `esq backlog rank --lens` sorts by

`/esq:roadmap` records the owner's criterion above `## Now` as `**Lens:** <words>` and
`**Tiers:** <term> · <term> …`, each term up to three words joined by `+` — a type, a concern and a layer
(`app`, `infra`) — and an optional level. `parseTiers` reads only the `**Tiers:**` line, and only above the first
`## ` heading. `rank --lens` orders the uncovered rows by it, and `esq backlog add` takes its level for a
row given none. Rename the token and the derive is refused, while capture silently falls back to the
type's level.

## Scenario P-07 — the state span and the judgment tokens `esq roadmap refresh` reads

`/esq:roadmap`'s template writes each entry's state line as `**state:** <!-- GENERATED -->`. `esq roadmap
refresh` rewrites only the span between `<!-- GENERATED -->` and `<!-- /GENERATED -->`, keeps every byte
after the closing marker, fills a bare opening marker without a judgment, and hands back as `legacy` a
line with text after the opening marker and no closing one. The closing marker is written by the CLI
alone, so no template carries it. In the prose, `parked — ` makes the entry roll up `parked`, and a
verdict scoped to one plan, `acceptance unmet (<plan-slug>)`, `acceptance unproved (<plan-slug>)` or
`acceptance evidenced (<plan-slug>)` (and `acceptance met (<plan-slug>)`, which the CLI also reads but
no template writes yet), settles the `acceptance` judgment for that plan alone. The slug is the one the
facts render as `plan <slug> complete`. An unscoped verdict settles nothing: one plan's verdict must
never silence a second item's plan, or a follow-up plan, completing under the same entry later. Rename
the marker and every entry reads as legacy, so the agent is spawned on every run. Rename a verdict
token, or drop its scope, and the same acceptance judgment comes back on every refresh.

## Scenario P-08 — the audit Source and resume row a security audit writes

`/esq:review security` writes its brief's `Source:` as `/esq:review on audit@<full 40-hex HEAD>, <date>`.
`briefPlan` matches `audit@` followed by the full hash and answers `plan: null` with that commit as
`audit`, which `/esq:fix` takes as the base of its re-review. The same run files the groups its bound did
not reach as one backlog row whose Summary opens `Security audit — not yet covered: ` and whose Source
is `review: audit@<hash>`; `esq review audit-scope` returns those rows as `resume`, and the next audit
starts from them. Rename the Source token and every audit brief is refused as a plan miss; rename the
summary prefix and every audit restarts from the first group, silently.

## Scenario L-01 — the lessons entry `esq lessons match` reads

`esq lessons add` writes each entry of `docs/LESSONS.md` as `## L-<10 hex> · <kind> — <cue>`, then a
`- **Paths:**` item whose inline-code spans are the paths it is about. `parseLessons` finds an entry
by that heading and `esq lessons match` matches its `**Paths:**` spans against the paths a plan,
build or review holds. The CLI is the one writer, so no skill template writes the shape and
`check-conformance.sh` holds no clause for it: `tests/cli/lessons.test.mjs` pins it. Every line after
the heading ends with ` <!-- L-<id> -->`, so that the `merge=union` merge never coalesces two entries.

## Scenario E-01 — the expertise module lines `esq expertise match` reads

An expertise module (`plugin/expertise/<name>.md`, frontmatter `name` equal to the file stem and
`description`) carries these lines of its own after its H1:

| Token | Parsed by |
|---|---|
| `**As of:** YYYY-MM-DD` | `parseExpertiseModule` reads the date, and `esq expertise match` answers `asOf`, `ageDays` and `stale` (over 180 days) from it |
| `**Paths:**` | its inline-code spans are the paths the module covers; `esq expertise match` matches them segment-wise against the paths a plan, build or review holds, a span ending in `/` naming a directory anywhere in the path |
| `**Stack:**` (optional) | its inline-code spans are npm package names or `@scope/*`; `esq expertise match --all` answers, per module, the packages the project's root and tracked `package.json` files declare that meet one |

A module whose lines do not parse lands in `unread` and is never matched, silently for every flow that
relies on the match. The module author is the writer, so no skill template writes the shape and
`check-conformance.sh` holds no clause for it: `scripts/check-plugin.sh` refuses a module missing a
line or carrying a malformed one, and `tests/cli/expertise.test.mjs` pins the reading.

## Scenario R-01 — the store-release ledger `esq release` reads

`esq release init` writes `docs/RELEASES.md`: the config fields `**Stores:**`, `**Bundled paths:**`,
`**Hold while in review:**`, `**Version file:**`, `**Build:**`, `**Notes:**` and `**Locales:**`, then one
`## <Store name>` table per store (`Version | Build | Commit | State | History`), then `## Owed on the next
store build` and `## Settled`. `parseLedger` finds each by that token, and `esq release status`, `record`,
`owe` and `esq validate` read nothing else. The CLI is the one writer, so no skill template writes the
shape and `check-conformance.sh` holds no clause for it: `tests/cli/releases.test.mjs` pins it.

## Scenario R-02 — the notes file `esq release notes-check` parses

`/esq:release cut` writes `docs/releases/<version>.md`. `notesCheck` maps a section to its store by the
heading `## Google Play` or `## App Store`, reads Play's one fenced block as `<xx-YY>…</xx-YY>` language
blocks, and reads each App Store localization from a `### <name> (<code>)` heading followed by its fenced
block. Renamed in the template, a section is refused as no store, or every localization reads as missing,
and the cut cannot pass its own guard.
