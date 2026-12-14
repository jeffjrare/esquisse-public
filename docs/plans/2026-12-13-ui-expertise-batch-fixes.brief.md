# Fixes brief: Ship two UI expertise modules: navigation that keeps your place, charts that read at first glance

Source: /esq:review on ui-expertise-batch, 2026-12-13
Reviewed at: 0a982e2

## 🟢 Fix now (safe)
Mechanical, contained, one clearly-correct fix each. /esq:fix applies these.
- A developer whose chart or dashboard file has a lowercase name gets no charts module from `esq expertise match`. `frontend/src/components/ui/chart.tsx` (shadcn/ui's chart component), `pages/dashboard.tsx`, `pages/dashboard.vue` and `components/sparkline.tsx` all miss, because `*Chart*`, `*Dashboard*` and `*Sparkline*` are case-sensitive and `*-chart.*` needs a prefix. That breaks the Done-looks-like condition "a dashboard screen or a sparkline loads esq:charts-and-dashboards". — `plugin/expertise/charts-and-dashboards.md:10` — fix: add `chart.*`, `dashboard.*`, `*-dashboard.*`, `sparkline.*` and `*-sparkline.*` to `**Paths:**` — verify: `plugin/bin/esq expertise match frontend/src/components/ui/chart.tsx frontend/src/pages/dashboard.tsx src/components/sparkline.tsx frontend/src/lib/email.ts backend/src/services/stats.ts frontend/src/pages/Detail.tsx docs/charter.md` should list the first three paths under esq:charts-and-dashboards and none of the last four, then `./scripts/audit.sh` should PASS.

## For /esq:fix and /esq:plan
<!-- Corrective brief. /esq:fix applies the 🟢 items; /esq:plan plans the 🟡 items;
🔴 items need a human answer first. Do not edit below this line. -->
