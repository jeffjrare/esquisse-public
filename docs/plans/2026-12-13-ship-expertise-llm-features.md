# Ship the AI-features expertise: cost caps, structured output, caching, refusals, live checks

**Epic:** esq-decides-implementation-detail

**Branch:** esq/ship-expertise-llm-features

**Origin:** main

**Reviewed at:** cb40503b60d2132f427f30f24dcad59ee4b4e1be

## Context
B-197 (user, 2026-10-23) is the last open batch of the expertise catalog: features that call a paid model. The catalog has 27 modules and none owns that domain. Two rules touch it from outside: `esq:web-security` treats a URL or tool call an AI agent proposes as user input, and `esq:credits-and-abuse` says an estimate endpoint must not run the model. The user's reference stack (`/home/jeffgirard/.config/esq/stack.md`) states "AI: Anthropic only, through the official SDK, behind one gate function in the backend (structured output)". So every app esq builds for this user that has an AI feature starts that feature from zero: an uncapped key, retries that bill twice, a schema keyword the provider ignores, a prompt cache that never hits, a refusal shown as a crash, and a prompt change "verified" by suites that stub the model. The two reference projects learned these rules at a cost. The AI layer under `backend/src/core/services/ai/` in the first, with its `ai-import` and `import-live-check` project skills, and `backend/src/services/ai/` in the second, with its `smart-ai-improvements.md` notes (duplicate-input hashing, never re-paying for the same file). They are the build session's sources: their rules are carried over, generalised, and stripped of any project name.

## Goal
A developer whose change adds or edits a model call gets from `/esq:plan`, `/esq:build` and `/esq:review` the rules (mechanism, *why*, *fix*, *check*) that keep spend bounded, outputs well-formed, the cache paying off, refusals understandable and prompt changes measured on real input, with no configuration. The person using their app gets an AI feature that does not lose their input, bill twice or hang.

## Done looks like
- A plan or review touching an AI service directory (`ai/`, `llm/`, `*-ai/`), an SDK wrapper (`*anthropic*`, `*openai*`) or a prompt file (`*-prompt.*`, `prompts/`) loads `esq:llm-features` from `esq expertise match`. Near-miss paths (`email.ts`, `mail/`, `Detail.tsx`, `maintenance/`) do not load it.
- A new session in a project depending on `@anthropic-ai/sdk`, `openai`, `ai`, `@ai-sdk/*`, `@google/genai`, `@mistralai/mistralai`, `langchain` or `@langchain/*` names `llm-features.md`. A project depending on none hears nothing new.
- `/esq:review security` reads the module when its entry is matched or in the stack, or when the code shows a model call.
- Faced with a new AI feature, the module tells the developer:
  - how to cap spend before the call (a worst-case reservation, not a count of finished calls);
  - why SDK retries stay off for long generations;
  - what structured output guarantees and what it does not (schema keywords the provider ignores need a server-side clamp);
  - how to lay out a prompt so the cache hits, and how to see that it did;
  - what to show on a refusal or a truncated answer;
  - how to prove a prompt change on a real input without any test spending money.
- One writer per fact. SSRF and agent tool calls stay `esq:web-security`'s. Credits, refunds and estimate endpoints stay `esq:credits-and-abuse`'s. Sending personal information to a provider outside Québec stays `esq:privacy-loi25`'s. A job that runs a long call twice stays `esq:background-jobs`'s. The new module points to each of them, and credits-and-abuse's scope paragraph points back. No module names a client project, a person, a backlog ID or a decision slug.

## Approaches considered
1. **One new module under the existing expertise contract, plus pointer edits (chosen).** *Benefit:* no code change, because `check-plugin.sh`, `check-structure.sh`, `esq expertise match` and the SessionStart hook already validate, list, match and announce a new file. This is how batches 2 to 5 and the security batch shipped. *Limit:* a model call written in a file whose name shows nothing AI-related matches only through the stack signal or the reviewer's judgment.
2. **Several modules (`llm-cost`, `llm-structured-output`, `llm-evaluation`).** It loses: one feature crosses all of these at once (the gate function holds the cap, the schema and the refusal handling), so splitting them would load three modules for every AI change and repeat the gate-function rule three times. Section reads (`esq expertise read <name> <id…>`) already let a worker read only the part it needs.
3. **Fold the rules into `esq:credits-and-abuse` and `esq:web-security`.** It loses: neither module's paths match an AI service directory or a prompt file, and structured output, caching and live checks are not abuse or web security.

The blind Codex counter-plan did not run: Codex answered that its usage limit was reached.

## Recommendation
Approach 1, as one phase with one task: the module, its README row and the pointer edits in one commit, then the audit.
- **Owning component** (ARCHITECTURE § `plugin/expertise/<name>.md` + `plugin/lib/expertise.mjs`): the module owns the knowledge. No CLI, hook or check changes. If the parsed format cannot express this module, the defect is in `plugin/lib/expertise.mjs`; the format is not bent to fit.
- **Shape, as the other modules have it:** frontmatter `name: llm-features` and a description of at most 460 characters, `**As of:**`, `**Paths:**`, `**Stack:**`, the 180-day line, project-skill precedence, and the "documented, not yet tested in a shipped project" paragraph, reworded to say that two shipped products back these rules but the generalised form is untested. General rules come first. Provider-specific facts are written as conditional, as background-jobs does for BullMQ: Anthropic first, because the reference stack uses it, and an OpenAI note only where the mechanism differs. Every *check* runs against the developer's own tree, a stubbed client or one deliberate hand-run call, never a deployed service.
- **`llm-features` owns, one section each:**
  - *One gate for every call:* every model call goes through one server-side function that takes instructions, a schema and a validator, holds the client, the limits and the usage record, and names no product concept, so a second feature reuses it instead of opening a second, uncapped path. The key lives only on the server.
  - *Spend is reserved before the call:*
    - Admission writes a row at the worst-case cost (input tokens counted, plus the answer ceiling) under one lock, and dispatches with exactly the reserved ceiling.
    - Limits count admitted attempts, never finished calls, because cancelling the waiting screen stops nothing upstream.
    - One call in flight per tenant. A per-tenant day share no larger than a fraction of the global day, so two heavy tenants cannot block a third. Admission fails closed.
    - SDK retries off (`maxRetries: 0`) for long or streamed generations: a retry is a second full-price answer nobody sees. The user, who still has their input, retries.
    - Cost is computed from the response's `usage` against a dated price table, cache reads and writes included.
    - Each limit is a config value, and `0` disables it only for the hand-run check, never in a deployed environment.
    - Points to credits-and-abuse for user-facing credits, refunds and estimates, and to web-security for rate limits.
  - *Structured output is a format, not validation:*
    - Use the provider's schema-constrained output, then validate with the app's own schema anyway.
    - A schema keyword the provider does not enforce (length or count limits, depending on the provider's documented subset) is inert, so the server clamps or refuses after the answer.
    - A cap refuses the whole answer when its shape says the parse went wrong; a clamp truncates a list nobody reads to the end. Choose per field.
    - Never state a ceiling to the model in the prompt or the schema: the model rations itself.
    - A stop for the length limit (`max_tokens`) means a truncated answer, so it is a failure, never a partial success.
    - Model-written text that reaches a screen carries structure (a source line, an ISO date validated as a real day), never free prose that is trusted.
  - *Prompt caching:*
    - The stable part goes first (tools, system instructions, schema, examples) and the variable input last. The cache breakpoint goes after the stable part.
    - Nothing that changes per request (a timestamp, a user id, a request id) goes into the cached prefix.
    - Below the provider's minimum cacheable length nothing is cached. The cache lives for minutes unless a longer TTL is bought.
    - *Check:* `usage` shows cache-read tokens on the second identical call.
    - Before any call, an identical input already processed is found by a content hash, so its result is reused instead of paid for again.
  - *Refusals, errors and untrusted input:*
    - A refusal stop, a provider error (429, overload, timeout) and a refused answer each reach the user as a visible state (`esq:forms-and-failures`): the input is kept, the refusal says what to change, and the user's text is never quoted back.
    - A deterministic, free input screen runs before any paid call, cheapest guard first. All guards run before the request answers when the work continues in the background.
    - Model output is untrusted input to the server. A URL or tool call it proposes goes through `esq:web-security`'s guard.
  - *What is stored:* nothing sent to or returned by the model is logged or kept by default: counters, ids and rule names only, in usage rows, error reports and logs. Keeping any text is a retention decision disclosed in the privacy policy, and sending personal information to a provider outside Québec is `esq:privacy-loi25`'s.
  - *Long calls outlive their request:* a parse taking more than a few seconds runs after a `202`, against a server-side draft row whose status the screen polls. The status and its payload cannot disagree, a re-run gets a new run id so a stale tab cannot confirm it, and running twice is `esq:background-jobs`'s.
  - *Proving a change on real data:*
    - No test spends money: the client is injected or mocked in every suite.
    - A prompt or model change is proved by one hand-run call on a real fixture, skipped when the fixture variable is unset. The fixture's contract (coverage, minimum counts) is stated per run, not as constants in the script. The result is measured from the stored output, not the screen.
    - A run that fails its contract is fixed at the source and paid for again, never resolved by relaxing the assertion to the run already bought. Budget two runs, and keep the previous instructions one `git show` away.
    - Instructions state outcomes and constraints, never a step-by-step procedure.
    - Model id and thinking depth are config values, and spend figures taken on either side of such a change are not comparable.
    - Sampling parameters the current model rejects are not sent: check the model's documentation.
  - **Paths:** `ai/`, `llm/`, `prompts/`, `*-ai/`, `*-ai.*`, `Ai*`, `AI*`, `*llm*`, `*Llm*`, `*LLM*`, `*anthropic*`, `*Anthropic*`, `*openai*`, `*OpenAI*`, `*-prompt.*`, `*Prompt.*`. Not `*ai*` or `*prompt*`: they match `email`, `detail` and every prompt dialog.
  - **Stack:** `@anthropic-ai/sdk`, `openai`, `ai`, `@ai-sdk/*`, `@google/genai`, `@mistralai/mistralai`, `langchain`, `@langchain/*`.
- **Pointer edits:**
  - credits-and-abuse's scope paragraph gains one clause: a model call's admission, reservation and token limits belong to `esq:llm-features`.
  - `plugin/skills/review/references/security-audit.md`'s join list gains `esq:llm-features` on the same terms as the others. What `/esq:review security` takes and returns is unchanged, so its README row stays.
  - README `## Expertise` gains the module's row in alphabetical order (after `esq:landing-seo`).
- **Sources, checked by build before it sets `**As of:**`** (at most 3 searches per fact that changes a rule):
  - Load the `claude-api` skill for Anthropic model ids, pricing, structured outputs and their supported schema subset, prompt caching (minimum length, TTLs, multipliers, the `usage` fields), stop reasons (`refusal`, `max_tokens`), errors and retries, effort, and which sampling parameters each model rejects.
  - OpenAI's structured-outputs and prompt-caching docs, for the one-line conditional notes.
  - The two reference projects' AI layers and skills named in Context. A fact taken from them is re-stated as general practice and carries no project identifier.
- Reference stack: Anthropic only, official SDK, one gate function, structured output (`/home/jeffgirard/.config/esq/stack.md`). Remedies stay conditional, so a project on another provider reads them too.

## Security notes
The module is guidance, but it sets three trust boundaries into every app esq builds: the provider key stays on the server behind the one gate, the user's content sent to a third party is neither logged nor kept without a disclosed decision, and model output is untrusted input (a URL or tool call it proposes is checked like a user's). No *check* calls a deployed service, carries a real key, or asks for a prompt-injection payload aimed at anything but the developer's own development server.

## Phases

Single phase: one module, its pointers, and the audit.

### Phase 1 — The AI-features module
- **Goal:** a change to a model call loads llm-features, a session whose stack holds an AI SDK hears of it, the review audit joins it, and the unit passes the audit.
- **Files touched:** `plugin/expertise/llm-features.md` (new), `plugin/expertise/credits-and-abuse.md`, `plugin/skills/review/references/security-audit.md`, `README.md`
- **Expertise:** `esq:credits-and-abuse`, `esq:web-security`, `esq:privacy-loi25`, `esq:background-jobs`, `esq:forms-and-failures` (each read so the new module points to it instead of restating it)
- **Tasks:**
  - Task 1.1: add `llm-features` (Recommendation's ownership, paths, stack and sources) with its README row. In the same commit, credits-and-abuse's scope paragraph points to it and security-audit.md's join list gains `esq:llm-features`. Record in the execution log the sources and dates checked, and which rules come only from the reference projects, with no external source.
- **Verification:**
  - `(auto)` `grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|household|maisonn|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' plugin/expertise/llm-features.md` — no match (exit 1): no project identifier, backlog ID or decision slug was carried over.
  - `(auto)` `plugin/bin/esq expertise match backend/src/core/services/ai/client.ts backend/src/services/ai/extraction-prompt.ts backend/src/services/AIService.ts frontend/src/features/smart-ai/ImportPanel.tsx backend/src/lib/anthropic.ts backend/src/llm/router.ts frontend/src/lib/email.ts backend/src/services/mail/send.ts frontend/src/pages/Detail.tsx backend/src/maintenance/run.ts` — esq:llm-features lists the first six paths and none of the last four; `unread` is empty.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"@anthropic-ai/sdk":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` names `llm-features.md`.
  - `(auto)` `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","next":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs` — `additionalContext` does not name `llm-features.md`.
  - `(auto)` `grep -c 'esq:llm-features' plugin/skills/review/references/security-audit.md plugin/expertise/credits-and-abuse.md README.md` — each file counts at least 1.
  - `(auto)` `./scripts/audit.sh` — PASS: plugin and structure (24 skills, 28 expertise modules, each in the README's `## Expertise`, descriptions within 460 characters), the product suites and conformance.

## Rollout
- `(user)` Publish the release with `./scripts/update.sh`, then confirm that a new session in a project depending on `@anthropic-ai/sdk` opens with the esq expertise line naming `llm-features.md`.

## Risks
- **Pre-mortem: the module never loads where the call is written.** A model call in a file named for its feature (`importService.ts`) matches no path. The stack signal names the module at session start in any project with an AI SDK, and the security audit joins it when the code shows a model call. The path spans cover the usual homes of a gate function, an SDK wrapper and a prompt file.
- **Broad spans:** `Ai*` and `AI*` also match a rare unrelated name (`Aim.tsx`, `AIRPORT_CODES.ts`). The cost is one extra read, done by section through `esq expertise read`, never a wrong rule. The near-miss paths in the match step guard the common false positives.
- **Fast-aging facts:** model ids, prices, cache minimums and TTLs, the structured-output schema subset, and which sampling parameters a model rejects. Each carries its source and date, and the 180-day line applies. Fixed numbers (prices, minimums) stay out of rules where possible: a rule names the `usage` field or the doc to read.
- **Carrying a project's tradeoff as a law:** the reference projects chose specific shares (a third of the global day), caps and a three-strikes pause. The module states the mechanism and leaves every number to the product owner, as credits-and-abuse does.

## Open questions
None: the scope and sources were set by the user (B-197, filed 2026-10-24), and the shape follows the four batches already shipped.

## Execution log
<!-- Appended by /esq:build, one entry per phase executed. Do not edit manually. -->

### Phase 1 — completed 2026-12-13

**Plan committed at:** d3d7427

**Commits:** 3cc5279

**Verified:** 3cc52795b439852e1cebeba4cf35b34057942dfe
- `grep -niE 'tamialog|tamival|events-tracker|goprosperia|prospection|synergie|household|maisonn|B-[0-9]{3}|\bD-[a-z]+(-[a-z]+)+' plugin/expertise/llm-features.md`
- `plugin/bin/esq expertise match backend/src/core/services/ai/client.ts backend/src/services/ai/extraction-prompt.ts backend/src/services/AIService.ts frontend/src/features/smart-ai/ImportPanel.tsx backend/src/lib/anthropic.ts backend/src/llm/router.ts frontend/src/lib/email.ts backend/src/services/mail/send.ts frontend/src/pages/Detail.tsx backend/src/maintenance/run.ts`
- `d=$(mktemp -d) && printf '{"dependencies":{"@anthropic-ai/sdk":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `d=$(mktemp -d) && printf '{"dependencies":{"react":"1","next":"1","express":"1","tailwindcss":"1","zod":"1"}}' > "$d/package.json" && printf '{"hook_event_name":"SessionStart","source":"startup","cwd":"%s"}' "$d" | node plugin/scripts/session-expertise.mjs`
- `grep -c 'esq:llm-features' plugin/skills/review/references/security-audit.md plugin/expertise/credits-and-abuse.md README.md`
- `./scripts/audit.sh`

**What got built:** plugin/expertise/llm-features.md: the 28th expertise module, eight sections (one gate, spend reserved before the call, structured output, prompt caching, refusals and untrusted input, what is stored, long calls, proving a change), with its README row; credits-and-abuse's scope paragraph and the security audit's join list point to it.

**Verification:**
- (auto) project-identifier grep over llm-features.md — no match (exit 1)
- (auto) esq expertise match on the ten paths — esq:llm-features matches exactly the first six; unread empty
- (auto) SessionStart hook, @anthropic-ai/sdk project — additionalContext names llm-features.md
- (auto) SessionStart hook, react/next/express/tailwindcss/zod project — llm-features.md not named (count 0)
- (auto) grep -c esq:llm-features — security-audit.md 1, credits-and-abuse.md 1, README.md 1
- (auto) ./scripts/audit.sh — Clean, 7 checks: 24 commands, 28 expertise modules, README coverage, product suites; 29 s

**Surprises / decisions made during execution:** - Sources checked 2026-12-13: the claude-api skill (docs cached 2026-11-03) for structured outputs' unsupported keywords (minimum/maximum/multipleOf, minLength/maxLength, complex array constraints, recursive schemas; the Python/TypeScript helpers strip them and validate client-side), prompt caching (render order tools→system→messages, minimum 512–4096 tokens by model, 5-minute default TTL from request start, 1-hour TTL at a higher write, usage cache_read_input_tokens / cache_creation_input_tokens), stop_reason refusal (HTTP 200, stop_details) and max_tokens, maxRetries default 2 with timeouts retried, output_config.effort with per-model defaults, and temperature/top_p/top_k rejected (400) on the newest models and on API version 2026-10-21. OpenAI's structured-outputs and prompt-caching guides (developers.openai.com, fetched 2026-12-13): strict mode enforces minLength/maxLength/pattern/format, numeric bounds and minItems/maxItems on standard models but not fine-tuned ones, and rejects allOf/not/if-then-else; caching is automatic above a minimum and reported in usage.input_tokens_details.cached_tokens. That OpenAI enforces length keywords is a real divergence from Anthropic, so the module states it conditionally rather than as a universal rule.
- Rules from the two reference projects alone, with no external source: worst-case admission under one lock and limits counting admitted attempts; one call in flight per tenant and a per-tenant fraction of the global day; config limits whose 0 disables them only for the hand-run check; cap-versus-clamp per field; never stating a ceiling to the model; structure-only model text on screen; content-hash reuse of an input already processed; the free deterministic screen run before the paid call, every guard before the 202; nothing sent or returned kept by default; the 202 plus polled draft with a status/payload check constraint and a new run id per run; no test spending money, the hand-run fixture with its contract given per run, fix-at-source with a two-run budget; instructions as outcomes rather than procedure; effort as a config value.
- None of the plan's tasks diverged.

**Backlog candidates:** None.

**For Phase 2:** Last phase: the unit is ready for /esq:review. The (user) rollout line stays: publish with ./scripts/update.sh, then confirm that a new session in a project depending on @anthropic-ai/sdk names llm-features.md.
