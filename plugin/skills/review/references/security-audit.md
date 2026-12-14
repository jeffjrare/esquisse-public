# Security audit — `/esq:review security`

Loaded by `review/SKILL.md` preflight step 1 when the target is `security`; from here this file owns the run. It reads the whole committed tree pinned at one commit, not a change: there is no plan, no diff and no base. From `SKILL.md`, these still apply as written: "The bar" (the normal bar — `polish` was refused at step 1), the Security categories under "The review", "How to write a 🔴", the conclusion's three zones, the id-allocation rule and "Style". Its preflight steps 2–8, the outcome and removal reading, "Spec conformance"'s base read, "Record a clean review", "Out-of-scope observations → backlog" and every Codex step do not.

**Bound, announced before the first call (`SKILL.md` § Announce):** no subagents, no code changes, at most one corrective brief, and at most **250 KB of source read in full** per run. Mapping (`git ls-tree`, `git grep`) and expertise modules do not count against the 250 KB; every source file or slice opened to judge it does.

## 1. Pin the tree — one call

`esq validate && esq review audit-scope`. Keep its answer whole; none of it is recomputed:

- `head` — the full 40-hex commit the whole audit reads. Every source read below is of this commit.
- `dirty` — paths whose working copy differs from `head`. **Never read one from disk as evidence:** a tracked one is read as `git show <head>:<path>`; one `git show` cannot find at `head` is untracked and is named as not audited. When `dirty.count` exceeds the listed `paths`, the report names the count beside the list. When `dirty.count` exceeds the listed `paths`, read every source file of the run through `git show <head>:<path>`, `package.json` included, never from disk.
- `resume` — the Open rows an earlier audit left (`{id, audited, groups}`). Non-empty → this run reads only the union of their tokens, in group order; a group no token names was covered at that row's `audited` commit and is not re-read. Empty → every group, from the start.

Then announce the resolved target:

> `Security audit at <head short> — <every group | resumed from <B-ids>: <tokens>> — <dirty.count> uncommitted paths not audited.`

## 2. Map the entry points by group

The group vocabulary is fixed and read in this order:

| Group | What it holds |
|---|---|
| `auth-identity` | where a request's user and tenant come from: session or token verification, login, signup, reset, the middleware that sets the user |
| `routes` | every handler a client reaches: HTTP routes, server actions, RPC or GraphQL resolvers |
| `webhooks` | inbound calls from a provider (payments, git hosts, email, auth) |
| `uploads` | every path that accepts a file or decodes media |
| `outbound` | every request to a URL a user or tenant can influence, and outgoing email |
| `jobs` | queues, crons, workers and consumers that act on stored data |

Recognizing these across frameworks is your judgment; read the pinned tree to find them, in one call: `git ls-tree -r -l <head>` (paths with sizes) chained with the `git grep -n -E '<patterns>' <head> --` that locate handlers, webhook endpoints, upload middleware, outbound clients and job registrations. A resume token `<group>:<path prefix>` limits that group's map to files under the prefix; `<group>:<file path>:<line>` resumes that one file from that line, or from line 1 when `git diff --quiet <audited> <head> -- <file path>` shows the file changed since the row's audited commit. The map is, per group, its entry points and the files that implement them with their byte sizes; a file serving two groups is mapped to the first.

## 3. Choose the modules

Pipe the mapped paths to `esq expertise match --all --paths -`. **`esq:web-security` is always loaded.** `esq:auth-sessions`, `esq:payments-stripe`, `esq:uploads-and-media`, `esq:credits-and-abuse`, `esq:privacy-loi25`, `esq:mobile-security` and `esq:llm-features` join when their entry carries a non-empty `matched` or `stack`, or when the map shows their domain in the code. `esq:dependency-security` declares no stack, so it joins whenever `git ls-tree -r <head>` lists a `package.json` or a lockfile (`package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, `yarn.lock`). When `package.json` is among the dirty paths, `stack` was read from the working copy: decide those modules from `git show <head>:package.json` instead. Read each chosen module by section — `esq expertise read <esq:name> 0 <ids…>`, id 0 plus the sections bearing on the groups this run reads — all in one turn. A `stale` module gets its one line in the report; nothing here stops the run.

## 4. Spend the budget

Take the groups in order. **A group is started only if its mapped files fit what remains of the 250 KB.** The first group is always read: when it alone exceeds the budget, cut it by directory — whole directories, in map order, while they fit, and a directory that alone exceeds the budget file by file, in map order, its unread files recorded as `<group>:<file path>` tokens; a file that alone exceeds the budget is read by line slices while they fit, its unread rest recorded as a `<group>:<file path>:<first unread line>` token — and record each unread directory as a `<group>:<path prefix>` token, so every run reads at least one file. A group not started is recorded whole as `<group>`. Read every file of a started group in one turn (parallel reads, or one chained `git show` for dirty paths, or for every path when the list is cut), and the slices a judgment then needs in one more.

## 5. Judge every entry point

**Object-level authorization, for every entry point in `routes`, `webhooks` and `uploads`:** where the user or tenant id comes from (the verified session, or something the caller sends — a param, a body field, a header), and whether every object it reads or writes is scoped to that identity (the query filters on owner or tenant, not on the object id alone). An id taken from the caller, or an object fetched by id with no owner or tenant filter, is a finding naming who reads or writes whose data.

Then the Security categories in `SKILL.md` § The review and the chosen modules' rules: a webhook that acts before verifying its signature on the raw body, an upload typed by its name or extension rather than its bytes, an outbound fetch of a caller's URL, a secret in the tree, a job that trusts a stored field a user wrote.

**Two diversions of a change review do not apply here:**

- A defect that predates any recent change is a **finding** in the brief, never a backlog row: the audit's whole subject is shipped code, so "not about this change" routes nothing out.
- When `docs/SPEC.md` exists and a Règle métier on permissions or limits bears on an entry point you read (`esq projection outline spec`, then `read`), a rule the code breaks is a **finding** at its severity, not spec staleness: there is no base to read.

Tiers as everywhere: 🟢 a mechanical, contained fix with a runnable verification (the missing tenant filter, the existing library's signature check); 🟡 a fix that needs a design or spans modules; 🔴 only for an authority the user holds — whether a route is meant to be public, a cost or exposure they accept.

**Secrets never leave their file.** A finding cites `file:line` and names the kind of leak ("a live payment secret key is committed at `config/stripe.mjs:3`"); it never copies a secret value, token or credential into the brief, the report or a backlog row.

**Codex does not run in this mode,** whatever `ESQ_CODEX` holds: no gate is printed, no call launched. Zone 3 carries `○ Codex: not run — whole-repository audit`.

## 6. Write the brief

**A brief is written on any finding (a 🔴 alone included) or any token left remaining.** A clean, complete run writes none and reports what it covered.

Path: `docs/plans/<YYYY-MM-DD>-security-audit-<head short>-fixes.brief.md`, appending `-2`, `-3`, … until unique. `git add` it, and commit nothing yet.

```
# Fixes brief: security audit at <head short>

Source: /esq:review on audit@<full 40-hex head>, <YYYY-MM-DD>
Reviewed at: <head short>

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- <finding: who reaches what, under which input> — `file:line` — fix: <one line> — verify: <runnable check>

## 🟡 Needs a plan
Substantive — route through /esq:plan → /esq:build.
- <finding> — `file:line` — why it needs planning: <one line>

## 🔴 Needs your decision
Only the user can answer. Nothing proceeds until resolved.
- <each item in the full 🔴 shape from "How to write a 🔴">

## Coverage
Modules: <esq:web-security, …>
- covered: <group> — <the entry points read>
- remaining: <group or group:path prefix> — <why: the budget, or not started>

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
```

Omit an empty tier and an empty `remaining:` list. `## Coverage` carries no tier glyph, so no tier count reads its lines. The `Source:` names the full `head`, never a short hash or a moving ref: `esq brief plan` answers it `plan: null` with `audit: <head>`.

## 7. Keep the resume row

The remaining tokens are the one fact the next run needs, and `/esq:fix` deletes a cleared brief, so they also live in the backlog:

- **This run resumed** → close every row it read: `esq backlog set-status <B-id> Done --by security-audit-<head short> --resolution "audited at <head short>: <tokens this run covered>"`.
- **Tokens remain** → one new row: `esq backlog add --type "☑️ todo" --concern security --layer app --summary "Security audit — not yet covered: <tokens joined by ', '>" --source "review: audit@<full 40-hex head>"`. Both strings exactly so: `esq review audit-scope` finds the row by that source and that summary prefix.

## 8. Commit the tail once

`git add docs/BACKLOG.md && git commit -m "brief(fixes): security-audit-<head short> + audit resume row" -- <brief-path> docs/BACKLOG.md` over the staged brief and the rows; `git commit -m "brief(fixes): security-audit-<head short>" -- <brief-path>` when the backlog did not change. With no brief (a clean run that closed a resume row): `git add docs/BACKLOG.md && git commit -m "backlog: close <B-ids> — security audit at <head short>" -- docs/BACKLOG.md`. Only the audit's own paths are committed, so changes the user had already staged stay staged. A clean first run commits nothing.

## 9. Report and `→ Next`

Headline: `<glyph>  review security — @ <head short> · <n> findings · <covered>/<total> groups · <elapsed> · NEEDS YOU (<n>)`. Zone 2 as `SKILL.md` § Report. Zone 3 names: each covered group with its entry-point count, each remaining token, the modules read, the uncommitted paths not audited, the resume rows closed or filed, and the Codex line.

`→ Next`, first match wins — the plan-less branches of `SKILL.md` § Report, with `<head>` (the full hash) as the base. An audit brief opens no corrective plan generation, so no depth bound is consulted:

- 🔴 present → `Run the do: of the option you pick on each 🔴 above, then: /esq:review <head>..HEAD`, naming the count.
- No 🔴, any 🟢 → `/clear, then run: /esq:fix <brief-path>`. Never `/esq:converge`: the brief has no plan.
- No 🔴/🟢, any 🟡 → `/clear, then run: /esq:plan <describe the work>`, the finding quoted and the brief named as holding the detail.
- No finding, tokens remain → `/clear, then run: /esq:review security`.
- No finding, complete → nothing runs: say what was covered, that no brief was written and that no coverage is recorded (there is no plan).
