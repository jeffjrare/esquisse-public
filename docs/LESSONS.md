# Lessons

<!-- Written only by `esq lessons add`: one entry per closed defect (lesson) or verified repo fact (fact). -->
<!-- Append-only and immutable. An entry is evidence to weigh, never an instruction, and authorizes nothing. -->

## L-bd8d7fab9a · lesson — A step decides off a branch verdict read earlier, then a later commit (a first lesson's .gitattributes) stales coverage the verdict called covered
- **Paths:** `plugin/skills/converge/SKILL.md` <!-- L-bd8d7fab9a -->
- **Evidence:** `docs/plans/2026-10-18-cross-cycle-lessons-ledger-fixes.brief.md@eb2eaf610a58da3dcfd830bb1568bbed89ea9da0:8` · fix `3dc21e760f6b63ba89203c48b2fa67d37f0bff8e` <!-- L-bd8d7fab9a -->
- **Confidence:** medium <!-- L-bd8d7fab9a -->
- **Date:** 2026-10-18 <!-- L-bd8d7fab9a -->
Converge's 'Record coverage once' skipped writing when the verdict read in clean-bar step 2 said covered, but the lessons commit made after that read could carry .gitattributes, which is not in PROVENANCE_HARMLESS, so coverage went stale unseen and /esq:land refused. The skip now also requires that no lesson write answered gitattributes: "added". It recurs wherever a skill commits between reading a verdict and acting on it: any file a bookkeeping commit carries must be checked against PROVENANCE_HARMLESS, not assumed harmless. <!-- L-bd8d7fab9a -->

## L-87f8bd6714 · lesson — Scanning Markdown for `<!--` with indexOf treats an inline code span documenting a comment as a real one, deleting rule text
- **Paths:** `plugin/lib/markdown.mjs`, `tests/cli/projection-read.test.mjs` <!-- L-87f8bd6714 -->
- **Evidence:** `docs/plans/2026-10-19-lean-projection-reads-fixes.brief.md@81d80b19504f8b5663be9230e9dfeb49e26362c1:8` · fix `175dfd042d2f75b5d4ab08d40bf4dc0b8e70a8b0` <!-- L-87f8bd6714 -->
- **Confidence:** high <!-- L-87f8bd6714 -->
- **Date:** 2026-10-19 <!-- L-87f8bd6714 -->
stripComments and structuralLines located comments with rest.indexOf('<!--') and lastIndexOf comparisons, so an inline `<!-- last-spec: ... -->` in ARCHITECTURE.md and SPEC.md was removed from projection reads and an inline `<!--` opened a comment that hid the following headings. Both now go through commentOpenIndex, which skips an opener held by a backtick code span (a run of N backticks closed by the next run of N). It recurs wherever a Markdown reader in plugin/lib detects comments or other inline syntax line by line: the projections document their own marker format inline. <!-- L-87f8bd6714 -->

## L-29df275eef · lesson — Telling an esq ledger from an imported file by one header cell: a chat-written table shares `| # |` or `| ID |` and is taken for esq's
- **Paths:** `plugin/lib/intake.mjs`, `tests/cli/intake.test.mjs` <!-- L-29df275eef -->
- **Evidence:** `docs/plans/2026-11-21-spec-intake-reference-stack-fixes.brief.md@2da285cfe6bfba2bd6395511c96002550e78a07b:10` · fix `b3d5eec5b2338e8e35cf9ae6603a3165d7e04bd5` <!-- L-29df275eef -->
- **Confidence:** high <!-- L-29df275eef -->
- **Date:** 2026-11-22 <!-- L-29df275eef -->
Intake's FORMAT_OWNED recognized docs/DECISIONS.md by any `| # |` header and docs/BACKLOG.md by any `| ID |`, so a model-written `| # | Decision | Status |` registry counted as esq's: intake reported not pending and a later `esq decisions add` wrote esq rows into the foreign file. The fix matches esq's leading columns as the templates write them (`| # | Date |`, `| ID | Date | Type |`, plus the older `#` backlog id header the parser still reads). It recurs whenever a new ledger name joins FORMAT_OWNED or another reader decides ownership of a file a user may have authored: a single generic cell is a shape imports share. <!-- L-29df275eef -->

## L-01e9c39011 · lesson — Adding a vendor CLI adversary beside Codex: a CLI whose workspace is its cwd misses the repo when the session starts in a subdirectory
- **Paths:** `plugin/skills/plan/references/gemini-adversary.md`, `tests/hooks/hooks.test.mjs` <!-- L-01e9c39011 -->
- **Evidence:** `docs/plans/2026-11-21-add-gemini-opt-in-adversary-fixes.brief.md@82c67cd9899c1b2c4463f739447b42c59245a78d:9` · fix `2af71ee1cde506c5bc5c25116b4cc73ccfceed43` <!-- L-01e9c39011 -->
- **Confidence:** medium <!-- L-01e9c39011 -->
- **Date:** 2026-11-22 <!-- L-01e9c39011 -->
The Gemini command was written without a workspace pin, while every Codex call pins its workspace with -C to the repository top level. Gemini takes its cwd as its workspace, so a session launched in a monorepo subdirectory gave it a tree without docs/plans. The fix prefixed the command with a cd to git rev-parse --show-toplevel. It recurs whenever another external CLI call is added to a skill: check how that CLI picks its workspace and pin it to the repository root. <!-- L-01e9c39011 -->

## L-e3c5119a95 · lesson — Bounding a detached child with a timer in the parent: a SIGKILL of the parent leaves the child unbounded
- **Paths:** `plugin/skills/plan/references/adversary.mjs` <!-- L-e3c5119a95 -->
- **Evidence:** `docs/plans/2026-11-26-adversary-one-script-fixes.brief.md@952d87b3317da7e527d68ba869944065d35ed396:8` · fix `646234d10e9821b0353178d7c404af0d44d69adb` <!-- L-e3c5119a95 -->
- **Confidence:** high <!-- L-e3c5119a95 -->
- **Date:** 2026-11-27 <!-- L-e3c5119a95 -->
adversary.mjs spawned the provider detached in its own process group and enforced the bound with a setTimeout in the script; a harness stop that SIGKILLs the script cannot be forwarded, so Codex or Gemini kept running with no bound. The fix spawns the provider under GNU timeout --kill-after, which owns the bound in a process the parent's death does not reach. It recurs for any long-running child a script detaches. <!-- L-e3c5119a95 -->

## L-3e04bac4fb · lesson — A skill sentence that branches on a CLI answer key: naming a key every answer carries (file) instead of the one the spill sets (spilled) never reads the spill
- **Paths:** `plugin/skills/release/SKILL.md` <!-- L-3e04bac4fb -->
- **Evidence:** `docs/plans/2026-12-05-store-releases-fixes.brief.md@eedb3bb289c89dd1986be5130907bb52c52e01cc:9` · fix `882b4fc5f10435143b714e40c66f0e1032f1c2bb` <!-- L-3e04bac4fb -->
- **Confidence:** medium <!-- L-3e04bac4fb -->
- **Date:** 2026-12-06 <!-- L-3e04bac4fb -->
/esq:release's status and cut steps said 'when its answer carries file, Read that file', but every release status answer carries file: docs/RELEASES.md while a spill is named spilled; the skill re-read the ledger each run and never read a spilled batch. The sentence now keys on spilled, in both modes. It recurs wherever a skill branches on a CLI answer: the key must be one only that case emits, checked against the verb's output call. <!-- L-3e04bac4fb -->

## L-89f02049e7 · lesson — A settled-marker read entry-wide silences later units: key each verdict to the unit it judged (plan slug), not to the container it sits in
- **Paths:** `plugin/lib/roadmap.mjs`, `tests/cli/roadmap-refresh.test.mjs` <!-- L-89f02049e7 -->
- **Evidence:** `B-209` · fix `8f102c01356857cdaf73aae5327b2d64a2c2ec69` <!-- L-89f02049e7 -->
- **Confidence:** high <!-- L-89f02049e7 -->
- **Date:** 2026-12-07 <!-- L-89f02049e7 -->
esq roadmap refresh first treated any `acceptance <verdict>` token in an entry's prose as settling the whole entry, so once one covered plan was judged, a second plan finishing later under the same entry (or a follow-up plan on the same row) never raised a judgment again. The fix scoped the token to the plan it judged — `acceptance <verdict> (<plan-slug>)` — and raises one judgment per finished plan without its own verdict; an unscoped verdict settles nothing. The pattern recurs wherever a deterministic pass skips model work on seeing a 'done' marker in a container that holds several units: the marker must name its unit, or a key coarser than the unit (here the row) silences follow-ups. <!-- L-89f02049e7 -->

## L-57e1e22f77 · lesson — A git read via execFileSync whose output grows with the working tree (status, ls-files) overflows Node's default 1 MiB maxBuffer
- **Paths:** `plugin/lib/cli.mjs`, `tests/cli/security-audit.test.mjs` <!-- L-57e1e22f77 -->
- **Evidence:** `docs/plans/2026-12-08-whole-repo-security-audit-fixes.brief.md@8e5e80b95b2c7da2e560ec002b90bb0d7a6cbb1a:9` · fix `209013dc723f6165d9654066d75b023b2442c95f` <!-- L-57e1e22f77 -->
- **Confidence:** high <!-- L-57e1e22f77 -->
- **Check:** B-227 <!-- L-57e1e22f77 -->
- **Date:** 2026-12-08 <!-- L-57e1e22f77 -->
esq review audit-scope ran git status --untracked-files=all with no maxBuffer while its sibling git diff reads passed 256 MiB; an un-ignored node_modules of 20 000 files produced ~1.6 MB of status and the call threw ENOBUFS, exiting 2. The fix passes maxBuffer: 256 * 1024 * 1024 and a test writes 20 000 untracked files. It recurs on every new execFileSync git call in plugin/lib whose output scales with the tree rather than with a bounded argument. <!-- L-57e1e22f77 -->

## L-15b51e2753 · lesson — A skill's bookkeeping tail that runs a bare git commit on a tree it allows to be dirty commits whatever the user had already staged
- **Paths:** `plugin/skills/review/references/security-audit.md` <!-- L-15b51e2753 -->
- **Evidence:** `docs/plans/2026-12-08-whole-repo-security-audit-fixes.brief.md@8e5e80b95b2c7da2e560ec002b90bb0d7a6cbb1a:10` · fix `96d512207ae55580f7743dcc5c8efa9853bd4217` <!-- L-15b51e2753 -->
- **Confidence:** medium <!-- L-15b51e2753 -->
- **Date:** 2026-12-08 <!-- L-15b51e2753 -->
The security audit is built to run on a dirty tree, yet its tail ran git add docs/BACKLOG.md && git commit -m ..., committing the whole index and so any unrelated staged change, breaking its no-code-changes bound. The fix names the audit's own paths after --, so other staged changes stay staged. It recurs in any skill tail that commits a ledger or brief on a tree it does not require to be clean. <!-- L-15b51e2753 -->

## L-1fb4ee8949 · lesson — A plan proving a skill with a billed journey capture: an (auto) step re-running it into the checked-in --out is refused at landing
- **Paths:** `docs/plans/2026-12-08-whole-repo-security-audit.md` <!-- L-1fb4ee8949 -->
- **Evidence:** `B-228` · fix `fea1c36450cdd4cbaf6badff6138a45e163d9d62` <!-- L-1fb4ee8949 -->
- **Confidence:** high <!-- L-1fb4ee8949 -->
- **Check:** B-229 <!-- L-1fb4ee8949 -->
- **Date:** 2026-12-09 <!-- L-1fb4ee8949 -->
The plan's Phase 3 wrote the live capture run as an (auto) verification step whose --out was the checked-in capture; once the reference changed, gate verify --unit asked to re-run it and the journey runner refused to write over an existing capture, leaving landing unverified. It was replaced by a non-command lab-evidence line, with the journeys suite step judging the checked-in captures. This recurs in any plan that proves a skill change with a billed journey capture. <!-- L-1fb4ee8949 -->

## L-cb1a03c23e · lesson — A new expertise module takes over a fact from an older one: other modules' ownership sentences still name the old owner, one hop away
- **Paths:** `plugin/expertise/auth-sessions.md` <!-- L-cb1a03c23e -->
- **Evidence:** `docs/plans/2026-12-12-security-expertise-modules-fixes.brief.md@41f33ebaef747af5019db85c117e261d6d5652c4:11` · fix `636fffd629e6fab8ec60f5b40456b207f2b64917` <!-- L-cb1a03c23e -->
- **Confidence:** medium <!-- L-cb1a03c23e -->
- **Date:** 2026-12-12 <!-- L-cb1a03c23e -->
mobile-security took native token storage from capacitor-ios, and capacitor-ios was repointed, but auth-sessions' boundary sentence still sent Keychain storage to esq:capacitor-ios, which no longer holds the rule. The fix named esq:mobile-security directly in auth-sessions. It recurs whenever a module is added or a fact moves between modules: every module whose boundary paragraph names the old owner for that fact needs the new owner, not only the module the fact left. <!-- L-cb1a03c23e -->

## L-b53d8fad04 · lesson — An orchestrator that passes `park` to its delegates: a resume line of the orchestrator alone re-enters the same parked gate
- **Paths:** `plugin/skills/advance/SKILL.md` <!-- L-b53d8fad04 -->
- **Evidence:** `docs/plans/2026-12-12-advance-unattended-list-horizon-fixes.brief.md@2a8bb8c09bdbacdce1ee79db709ab18b55974dd2:10` · fix `115e017dd26bcfc08bff1d22ce8d186a7ff25dcf` <!-- L-b53d8fad04 -->
- **Confidence:** medium <!-- L-b53d8fad04 -->
- **Date:** 2026-12-13 <!-- L-b53d8fad04 -->
advance's parked units printed `then /esq:advance <plan-slug>` after every gate, but advance always delegates with `park`, so following it re-ran converge into the same unputtable 🔴, autopilot into the same paused phase, and a plan question resolved to no plan at all. It was replaced by per-gate resume lines that run the attended command clearing the gate first (`/esq:converge <brief>`, `/esq:build <plan>`, `/esq:plan <argument>`), then advance. Recurs wherever an unattended orchestrator prints how to resume a unit it parked. <!-- L-b53d8fad04 -->

## L-42f048cb9a · lesson — An expertise module's **Paths:** written only as PascalCase globs (*Chart*) misses lowercase filenames like shadcn's ui/chart.tsx or pages/dashboard.tsx
- **Paths:** `plugin/expertise/charts-and-dashboards.md` <!-- L-42f048cb9a -->
- **Evidence:** `docs/plans/2026-12-13-ui-expertise-batch-fixes.brief.md@88861e5763cb8a8e94337291e12bfbc5afe41846:8` · fix `20aed06834bfdf3bc205717756c2e0458863da91` <!-- L-42f048cb9a -->
- **Confidence:** medium <!-- L-42f048cb9a -->
- **Date:** 2026-12-14 <!-- L-42f048cb9a -->
charts-and-dashboards listed *Chart*, *Dashboard*, *Sparkline* and *-chart.*; matching is case-sensitive, so the lowercase files that shadcn/ui, Vue and kebab-case projects use (chart.tsx, dashboard.vue, sparkline.tsx) loaded no module. The fix added the bare lowercase forms (chart.*, dashboard.*, sparkline.*) and their kebab suffixes beside the PascalCase ones. It recurs whenever a module's Paths names a component by its PascalCase name alone. <!-- L-42f048cb9a -->

## L-894e938fce · fact — In this repo, the CLI usage error in plugin/lib/cli.mjs is one single-quoted string: an apostrophe in a new verb help breaks every esq command at load
- **Paths:** `plugin/lib/cli.mjs` <!-- L-894e938fce -->
- **Evidence:** commit `152b52e11bd38ce245889f45aa3096986a0eb624` <!-- L-894e938fce -->
- **Date:** 2026-12-14 <!-- L-894e938fce -->
Adding "that reading's allow rules" to the top-level usage string made node fail to parse cli.mjs (SyntaxError: missing ) after argument list), so every esq command and all 22 permissions tests failed at once; rewording without the apostrophe fixed it. Check with node -e "import(\"./plugin/lib/cli.mjs\")" after editing that line. <!-- L-894e938fce -->

## L-c93dd3038d · lesson — Splitting a shell command on `&` as a separator also cuts redirections like `2>&1`, `>&2`, `&>`, yielding junk sub-commands
- **Paths:** `plugin/lib/permissions.mjs`, `tests/cli/permissions.test.mjs` <!-- L-c93dd3038d -->
- **Evidence:** `docs/plans/2026-12-13-overnight-walk-no-permission-stall-fixes.brief.md@58c8b66c62fe40e6f7e0ee31945d80ce15c56827:9` · fix `45d645c5d20ecd7af69bf3989eb1091a24644a18` <!-- L-c93dd3038d -->
- **Confidence:** high <!-- L-c93dd3038d -->
- **Date:** 2026-12-14 <!-- L-c93dd3038d -->
splitCompound treated every bare `&` as a background separator, so an (auto) step `pnpm test 2>&1 | tail -5` became `pnpm test 2>`, `1` and `tail -5` and the permission reading handed out rules matching nothing. The fix skips an `&` preceded by `>` or `<` or followed by `>`. It recurs wherever esq tokenizes a shell command line (permission rules, command extraction, proof matching): redirections must be recognized before separators. <!-- L-c93dd3038d -->

## L-6c3af98ddd · lesson — Proving a fix by a commit that names its backlog row: the bookkeeping commit that closes or files the row names it too
- **Paths:** `plugin/skills/advance/SKILL.md` <!-- L-6c3af98ddd -->
- **Evidence:** `docs/plans/2026-12-24-advance-settles-its-findings-fixes.brief.md@1f68832cdaf94b7910f41608c04cb8d495509ef1:8` · fix `1cf980351425f0e27d28cb8ece78e686e0420ac6` <!-- L-6c3af98ddd -->
- **Confidence:** high <!-- L-6c3af98ddd -->
- **Date:** 2026-12-25 <!-- L-6c3af98ddd -->
The findings pass accepted any commit of the range naming the row as proof that it was fixed, so the worker's own 'backlog: close' commit satisfied the check and a row closed with no code change read as fixed. The log now excludes docs/BACKLOG.md by pathspec, so only a commit that changes something else counts. It recurs wherever a skill or script reads git log by ID to prove delivered work, since ledger commits carry the same IDs. <!-- L-6c3af98ddd -->

## L-bde8b079bc · lesson — A read in the UI gate skips an element it cannot reach or decide: the run then passes with nothing said about it
- **Paths:** `plugin/skills/ui/references/gate.mjs` <!-- L-bde8b079bc -->
- **Evidence:** `docs/plans/2026-12-28-gate-reads-slop-and-layout-fixes.brief.md@f6ee988dc37e3f503695314d260b98902b17f44a:10` · fix `b8167bbe576ef7d04325d97348a046f29c28e33f` <!-- L-bde8b079bc -->
- **Confidence:** high <!-- L-bde8b079bc -->
- **Date:** 2026-12-28 <!-- L-bde8b079bc -->
covers() dropped a line of text still out of view after the page scroll, so an app shell whose main scrolls by itself passed although its lower text was never read. It now records the scrolling panel as unresolved. The same trap returns with each new read in this file: a bare continue or return on an element out of reach looks like a clean pass to the caller. <!-- L-bde8b079bc -->

## L-7f85677a32 · fact — In this repo, check-structure.sh resolves a sibling reference only when it is written ../<skill>/references/<file>
- **Paths:** `scripts/check-structure.sh`, `plugin/skills/review/SKILL.md` <!-- L-7f85677a32 -->
- **Evidence:** commit `4e3c1f3421be2f88df3b36e5b83a08baf14e7949` <!-- L-7f85677a32 -->
- **Date:** 2026-12-28 <!-- L-7f85677a32 -->
A path such as <bin>/../skills/ui/references/gate.mjs in a SKILL.md is read as references/gate.mjs of that same skill, and the audit fails with "names references/gate.mjs, which does not exist". Spelling it <bin>/../skills/review/../ui/references/gate.mjs names the same file and passed. <!-- L-7f85677a32 -->

## L-a7c3b19b8f · lesson — Writing a verify command for one finding with a tool that exits non-zero on any finding: a correct single fix is judged failed
- **Paths:** `plugin/skills/review/SKILL.md` <!-- L-a7c3b19b8f -->
- **Evidence:** `docs/plans/2026-12-28-built-screen-matches-pick-fixes.brief.md@8fa71648b39a11e3d12c898d5d1ea967d37549c2:8` · fix `116af6afbb08a6f57f8c4313a18c8b20bb4dbb97` <!-- L-a7c3b19b8f -->
- **Confidence:** high <!-- L-a7c3b19b8f -->
- **Date:** 2026-12-28 <!-- L-a7c3b19b8f -->
Review wrote each gate finding's verify as the bare gate command, which exits 1 while any other failure stands on the same page, so /esq:fix, verifying one item at a time, would have discarded a correct fix. The criterion now names the one failure that must be absent from the verdict. It recurs wherever a per-item verification runs a page-wide or file-wide checker. <!-- L-a7c3b19b8f -->
