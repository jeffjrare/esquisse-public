# Brief: Security audit of the whole codebase, not only the diff

## Task
A developer about to open their product to real users today gets security review only on what a plan just changed:
`/esq:review` reads a plan's diff or a commit range (`plugin/skills/review/SKILL.md:37`), and expertise modules load
only for touched paths. Holes already sitting in shipped code — an endpoint that returns another tenant's rows, an
unsigned webhook, an upload handler that trusts the extension — are never looked at until a customer or an attacker
finds them. After this change, the developer runs one security mode of `/esq:review` on their repository and gets
every hole the shipped security modules describe, ranked, in one fixes brief. `/esq:fix` applies the safe ones and
escalates the rest through the existing tiers. What wasn't covered is written down, so the next run picks it up
without being asked again.

## In scope
- A whole-repository security mode of `/esq:review`, started by a keyword on the existing command, not a new command.
- One map of entry points and trust boundaries: routes, handlers, webhooks, jobs, file and upload intake, outbound
  fetches, auth and session surfaces, and where the tenant or user identity comes from.
- Checking those entry points against **every security expertise module the project matches**. `web-security` is
  always loaded. The others load when the stack or the code shows them: `auth-sessions`, `payments-stripe`,
  `uploads-and-media`, `credits-and-abuse`, `privacy-loi25`.
- Object-level authorization (can user A reach user B's or tenant B's data) as a first-class check across every
  entry point, not one rule among many.
- Findings go into a plan-less fixes brief that `/esq:fix` already consumes. 🟢 are applied and verified, 🟡 go to
  `/esq:plan`, 🔴 go to the user in the standard option shape. Nothing is landed, because it is plan-less.
- A coverage record in the brief: which entry-point groups and which modules were checked, and which were not.
- README row and paragraphs for `/esq:review` updated in the same commit as the behavior (CLAUDE.md rule).

## Out of scope
- A new top-level command (`/esq:audit` or similar). The user should not have to remember a new name.
- Auto-running the audit from `/esq:advance`, `/esq:work` or any hook. It runs only when asked.
- Dependency CVE scanning, secret scanning of git history, infrastructure/host hardening (`deploy-vps`), and
  dynamic testing against a running app. This is a code read.
- Non-security modules (accessibility, design-system, testing-pitfalls, …) in this mode.
- A whole-repository Codex adversary. The existing provider contract is diff-only
  (`plugin/skills/review/references/adversary.md:36`), and building a separate one is later work.
- Re-running the full audit as the re-review after fixes (see Resolved decisions).
- Landing, `/esq:converge`, or recording `**Reviewed at:**` on any plan. An audit has no plan.
- Writing new expertise content. The audit uses the modules batches 1–5 shipped. A gap it hits is a backlog row.

## Resolved decisions
- First slice breadth: every matched security module over the mapped entry points, not authorization alone. The
  user chose this (2026-12-08 grill) over the row's narrower "entry points × object-level authorization" slice.
- Entry point: a mode of `/esq:review` — inferred from the B-210 row's own "What" and the standing rule that users
  never need to remember skill names (one routed entry point).
- Findings flow: the plan-less fixes brief path that already exists. The review rules for that path are at
  `plugin/skills/review/SKILL.md:246-250`, `:270` and `:274`, and the fix rules at `plugin/skills/fix/SKILL.md:84-92`.
  `/esq:fix` applies 🟢, re-review is a range review, and no land and no converge are offered. Inferred from the repo.
- What is audited: the committed tree at `HEAD`, pinned by its full hash. Uncommitted or untracked changes are named
  in the report as not audited. Inferred: the brief needs a stable address, and fixes commit on top of it. Raised by
  Codex.
- Age of a defect does not matter: in audit mode every demonstrated in-scope defect goes in the brief. Two normal-review
  diversions do not apply here. "Pre-existing" is not routed to the backlog as out-of-scope (`review/SKILL.md:309`),
  and a spec rule the code already broke is not demoted to staleness (`:161`). Without this the audit would file its
  own findings away. Raised by Codex.
- Re-review after `/esq:fix`: the existing range review of the fix commits, `<audited head>..<last fix>`. It checks
  the fixes and does not repeat the audit. The coverage record stays in the brief. Inferred from
  `fix/SKILL.md:90`. Raised by Codex.
- Module selection: `web-security` always. Each other module is loaded when stack detection matches it **or** when
  the entry-point map shows its domain in the code. Stack detection reads only `package.json`
  (`plugin/lib/expertise.mjs:123-150`), so a hand-rolled auth or a non-npm app would otherwise go unchecked. Raised
  by Codex.
- A brief is written whenever the audit has any finding, 🔴-only included, or left any slice uncovered. Today's rule
  writes one only for 🟢/🟡 (`review/SKILL.md:268`), and an audit's decisions and remaining coverage must survive the
  chat. A clean, complete audit writes no brief and says what it covered. Raised by Codex.
- Codex adversary in audit mode: not run in this slice, with the line `Codex: not run — whole-repository audit`. Its
  contract asks only for defects a diff introduces. Raised by Codex.
- Finding bar: the normal one (who hits it, under which input, what goes wrong, `review/SKILL.md:86`). A module rule
  the code simply doesn't exercise is no finding.

## Constraints & context
- `/esq:review`'s announced bound today is "no subagents, no code changes, at most one corrective brief". The audit
  keeps "no code changes" and "at most one brief". Its cost bound must be stated in the announce line before
  spending (CLAUDE.md: a bound named afterwards is a bill).
- A large repository is sliced (by entry-point group). Slices not reached are written in the brief's coverage record,
  so the next run resumes them without a hand prompt. A cut never loses the mandate.
- `esq brief plan` treats a brief as plan-less only when its `Source:` is a hex commit range (`plugin/lib/cli.mjs:128`).
  Otherwise it refuses without a sibling plan (`:152`). An audit brief needs a `Source:` form that this parser accepts
  and that `/esq:fix` treats like a range target.
- The CLI owns structure: the brief's Source form, the pinned hash and the coverage record's parsed shape. The model
  owns finding judgment and severity.
- The brief is committed to the repo. A finding cites `file:line` and describes the leak. It never copies a secret
  value, token or credential it found into the brief, the report or a backlog row.
- Parsed formats touched (brief `Source:`, any coverage block) go through `docs/CONFORMANCE.md` per the audit-scripts
  rules.
- No UI is involved. This is a CLI/skill change, so there is no user-facing screen flow.

## Done looks like
- On a fixture project with a known cross-tenant read, an unsigned webhook and an upload trusting the extension, the
  security mode of `/esq:review` writes one fixes brief that names all three with `file:line`, at the right tiers. The
  brief's `Source:` pins the audited commit and its coverage record lists the modules and entry-point groups checked.
- `esq brief plan` on that brief returns `plan: null`, and `/esq:fix` on it applies the 🟢 items, commits each one,
  and hands back a range re-review of its fix commits.
- A slice the bound didn't reach appears in the coverage record, and the next audit run starts from it.
- A clean repository gets a report naming what was covered and no brief.
- The README's `/esq:review` row and its paragraph describe the mode, and `./scripts/audit.sh` passes.

## Deferred to planning
- The keyword spelling (`/esq:review security`, `--security`, …) and how it parses beside `polish`/`--picky`.
- The `Source:` form for an audit brief (for example `audit <full-hash>`) and the matching change to `esq brief plan`
  and `/esq:fix`'s plan-less path.
- Whether the entry-point map is a CLI helper (deterministic discovery of route files, handlers, manifests) or model
  judgment, and how much of it the CLI can own.
- The coverage record's shape and where it lives in the brief so the next run can resume from it.
- How the audit is sliced and bounded per run (tokens, files, entry-point groups), and the exact announce-line bound.
- Whether the always-loaded `web-security` plus code-observed module selection needs a new `esq expertise match`
  input, or is done by the skill reading the map.
- Phasing: the CLI/parser change versus the skill body versus the fixture and conformance pins.

## For /esq:plan
<!-- This brief is the scoped input for /esq:plan. Run /esq:plan in a fresh session; it
will detect and consume this brief. Do not edit below this line. -->
