# Fixes brief: Ship the AI-features expertise: cost caps, structured output, caching, refusals, live checks

Source: /esq:review on ship-expertise-llm-features, 2026-12-13
Reviewed at: e1c979c

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- The one-in-flight rule never lets an unsettled admission row expire. A developer who follows it ships an app where a call whose process dies mid-generation (a deploy restart, an OOM kill, a crash before settling) leaves its row unsettled forever, so that tenant's AI feature refuses every later request until someone edits the database by hand. The long-call section already guards draft rows with a deadline; usage rows have no equivalent. — `plugin/expertise/llm-features.md:30` — fix: in that bullet's *Fix*, after "refuse a new admission while the tenant holds an unsettled row (inside the same lock)", add: "; a row left unsettled past the call's own timeout no longer counts as in flight: settle it as failed at its reserved cost, so a crashed call never locks its tenant out" — and extend the *Check* clause of the admission bullet or add one: "leave an admitted row unsettled past the timeout; the next admission for that tenant passes" — verify: `grep -n 'past the call' plugin/expertise/llm-features.md && ./scripts/audit.sh`

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
