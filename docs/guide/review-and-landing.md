# Review, fixes and landing

[← back to the README](../../README.md)

## Review, fixes and landing

Review covers the original goal as well as the code. Each finding is sorted by who
has to act on it:

| Finding | What happens next |
|---|---|
| 🔴 Needs your decision | You pick one of the options it presents; red comes first. "No preference" lets it take its recommended option |
| 🟢 Mechanical, contained fix | `/esq:fix` applies and verifies it; a red its own change explains (a stale mock, a missed import) is corrected and re-run once before it would escalate |
| 🟡 Substantive change | `/esq:plan` defines the work |
| Clean | The work moves on toward landing |

**On a built screen**, review reads two more things: the accessibility and layout floor
(contrast, focus, touch targets, layout, reduced motion), each failure named by element,
width and theme, and how close the screen is to the direction you picked. A gap nothing
explains is a finding: 🟢 when a colour or a style closes it, 🟡 when the composition has to
change. One the build kept with a reason is settled; one it listed as left is a finding. A
generic sign neither fixed nor kept with a reason is mentioned, never a finding. Review
reuses what the build recorded and starts the app, once, only for a screen whose read is
missing or that has changed since; a screen behind sign-in is opened with the test account
the build used, never your own login. When it cannot open a screen (no browser, an app that
will not start), it names it as not read and goes on.

`/esq:converge <plan>` runs review → fix for you and reports whether the work is
ready; it never merges. Run it from any branch: with nothing uncommitted, it goes to
the plan's branch itself, even when the work was already merged before its review; its
commits then land with a second `/esq:land`. Given a `/esq:check` brief, it applies the fixes and then runs
the review no one has run yet, rather than handing it back to you. A 🟡 left over is not a question for you: converge plans it,
builds it phase by phase and reviews it again, within the two-corrective-plan bound
below, and stops only on a decision that is yours. `/esq:check` is an optional, deeper phase-by-phase
reconciliation; it does not count as a review.

Corrections are bounded: a piece of work gets at most two corrective plans. Past
that, safe fixes still go through `fix` → `review` → `land`, and
`fix --accept B-NNN,...` records your decision to leave named findings unfixed — as
`Dropped`, never `Done`, and without skipping verification.

**Landing** checks the whole branch, not just the named plan: plans complete or
explicitly abandoned, findings dealt with, review done, every module the branch
deleted or left unused accounted for, working tree clean (screenshots and design
sources esq left behind are committed, never asked about). It
reuses verification that still holds and runs only what is owed. A red test is
diagnosed on the spot, alone and on the branch's origin: an inherited failure or a
flake lands, only a regression of the branch stops it. A red caused by your local
setup (a flag left on in a gitignored `.env`, a stale server, a cache, a test
database behind the branch's migrations — destructive ones included, since the test
suite owns that data; your local dev database too, after a dump that is its undo) is
fixed by the landing itself and reported with its undo, never handed back to you; only a
secret or a remote database is yours. A check the machine killed for low memory is re-run
once in the foreground after esq's own leftover servers are stopped. A backlog row the
branch only partly delivered is split: the delivered part closes, the rest becomes its own
row for you to triage whenever you like. It then merges
locally, listing once, by hat, the calls build decided for you with how to undo
each; silence is consent. Conflicts that need judgment come back to you with a recovery action.
When the feature needs more than a merge to reach users — a migration, an
environment variable, a restart — the plan's rollout steps are listed in the
landing report under **Rollout**, and the landing runs every step it can itself.
It stops only at a step that is yours — a push, a deploy, an action in your own
accounts, each one action with one result to confirm — and lists all of yours at
once, the push to test first; anything a command can check, it checks itself, and
after a push it reads the deploy's verdict before asking you to look. Once you have
done it, `/esq:land <plan> --from <n>` (or saying
done in the same session) carries on. esquisse never pushes. A plan that lands into
another plan's branch rather than your trunk has shipped nothing yet: the report
says where that parent stands and points at its next step, and the deployment
steps come when the parent lands. In a project that ships to an app store
(`docs/RELEASES.md` exists), the landing adds one fact line, how many changes since
each store's live version now wait for the next build, and records each device check
tagged `(store)` as owed on that build rather than asking you now; a push while a
version is in review carries a warning that it restarts that review. It never
proposes a store build: cutting one is yours, through `/esq:release cut`. When another plan is still in flight — a sibling from
the same roadmap entry first — the landing ends on its next command rather than on
"nothing to run". With nothing in flight, it names the roadmap's next `Now` (then
`Next`) entries and ends on `/esq:advance`, which walks them; "nothing to run" only
when the roadmap is empty too.

**Replacing a screen, an editor or a form** keeps what the old one did unless you
say otherwise. `plan` reads the old code and lists each capability it carried — the
autocomplete, the map picker, the geolocation — as kept or moved (and where), or
dropped. Dropping one is always your call, asked before anything is built, and every
kept one gets a check proving it works on the new surface; `build` walks that list on
the new screen, not just the new flow. `review` names the feature behind every file
the change deleted or left unused and where it lives now — one that lives nowhere comes
to you as a decision — and `land` refuses while any of them is unaccounted for.

**Manual checks** need an actual observation of the stated behavior, and the
build makes it with a browser tool when one is available: a "phone" check runs at a
phone-sized viewport. A native phone behavior (install, push, haptics, camera) never
stops the run: the build prepares the artifact (the APK, the link) and `land` asks you,
once and after the merge, only whether the result is right on your device. In a project
with `docs/RELEASES.md`, `plan` and `build` write such a check on app code as a `(store)`
step instead: it reaches users with the next store build, so `land` records it as owed on
that build and `/esq:release` shows it until you settle it. Any other
step left unobserved pauses the phase; resume with `/esq:build <plan>`, which picks up
from the log and existing commits.

**Reviewing work without a plan:** `/esq:review <full-commit-hash>` or
`<base>..<tip>`. Avoid bare `HEAD` after `/esq:work`: the last commit is then the
backlog update, not the change. A plan-less review ends at its findings; `land`
only operates on planned work.

**Auditing the whole codebase for security:** `/esq:review security`, before you open a
product or whenever you want shipped code read rather than a change. It reads the tree
committed at `HEAD` (uncommitted files are named, never read as evidence), maps its entry
points by group (identity, routes, webhooks, uploads, outbound requests, jobs), checks for
each route, webhook and upload where the user or tenant comes from and whether every object
it touches is scoped to them, and applies `esq:web-security` plus the security modules its
stack or code shows. A defect already in shipped code is a finding, whatever its age. One
fixes brief ranks them, with `file:line`, never a secret's value; `/esq:fix` applies its 🟢
items and hands back `/esq:review <audited commit>..<last fix>`. A run reads at most 250 KB
of source: the groups it did not reach are recorded in the brief's `## Coverage` and in one
backlog row, and the next `/esq:review security` starts from them. A clean, complete audit
writes no brief and reports what it covered. Codex never runs in this mode.
