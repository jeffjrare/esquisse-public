// `esq roadmap refresh` — the mechanical half of `/esq:roadmap` Mode B, so a refresh that needs no
// judgment costs no model (B-193). Pure: `refreshRoadmap` takes the roadmap text and the sources the
// CLI already read (backlog rows, in-flight units, plan standings, epic statuses, the Shipped count
// since the last derive) and answers the rewritten text plus the reports. It never reads or writes a
// file and never runs git; `roadmapRefresh` in `cli.mjs` gathers the sources and does the one write.
//
// The boundary (D-cli-owns-structure-model-owns-judgment): the CLI rewrites only the span between
// `<!-- GENERATED -->` and `<!-- /GENERATED -->` on each `**state:**` line, and moves done entries to
// `## Shipped`. It never writes prose, never reorders, never promotes and never decides acceptance:
// what it cannot settle it returns as a judgment — a legacy line with no closing marker, or a
// complete plan of an unclosed row (or of a plan-only entry) whose prose carries no verdict scoped to
// that plan, `acceptance <met|unmet|unproved|evidenced> (<plan-slug>)` — and an entry with a judgment
// is never evicted in that pass. An unscoped verdict settles nothing, so one plan's verdict never
// silences another plan completing later. The tokens are pinned in docs/CONFORMANCE.md § P-07.

export const GENERATED_OPEN = '<!-- GENERATED -->';
export const GENERATED_CLOSE = '<!-- /GENERATED -->';
const PARKED = 'parked — ';
const VERDICT = /\bacceptance (met|unmet|unproved|evidenced) \(([^()\s]+)\)/g;
const SETTLED = new Set(['Done', 'Dropped']);
const UNCLOSED = new Set(['Open', 'Planned', 'Needs-decision']);
const SHIPPED_LINE = /^- \d{4}-\d{2}-\d{2} · \S/;
const SHIPPED_KEPT = 5;
const REDERIVE_AT = 3;

function rowId(token) {
  const match = token.match(/^B-?(\d+)$/i);
  return match ? `B-${String(Number(match[1])).padStart(3, '0')}` : null;
}

// One token of a `**covers:**` cell: a backlog ID, an `epic:<slug>`, or a plan path.
function coverRef(token) {
  const id = rowId(token);
  if (id) return { kind: 'row', id };
  if (token.startsWith('epic:')) return { kind: 'epic', slug: token.slice(5) };
  if (token.endsWith('.md')) return { kind: 'plan', path: token.replace(/^\.\//, '') };
  return { kind: 'other', text: token };
}

function cellText(value) {
  return value.replace(/<!--.*?-->/g, '').trim();
}

// The entries in queue order (Now, Next, Later as the file orders them), each with the line span the
// eviction removes: its heading through its last field line, so a paragraph that follows an entry
// inside a horizon is never taken with it.
export function parseRoadmap(text) {
  const lines = text.split('\n');
  const entries = [];
  let horizons = 0;
  let horizon = null;
  let entry = null;
  lines.forEach((line, index) => {
    if (/^## /.test(line)) {
      horizon = line.match(/^## (Now|Next|Later)\s*$/)?.[1] ?? null;
      if (horizon) horizons += 1;
      entry = null;
      return;
    }
    if (!horizon) return;
    const heading = line.match(/^### (.+?)\s*$/);
    if (heading) {
      entry = { horizon, slug: heading[1], line: index, last: index, covers: '', needs: '', stateLine: null };
      entries.push(entry);
      return;
    }
    if (!entry) return;
    const field = line.match(/^\*\*([a-z][a-z /]*):\*\*(.*)$/);
    if (!field) return;
    entry.last = index;
    if (field[1] === 'covers') entry.covers = cellText(field[2]);
    else if (field[1] === 'needs') entry.needs = cellText(field[2]);
    else if (field[1] === 'state' && entry.stateLine === null) entry.stateLine = index;
  });
  return { lines, entries, horizons };
}

// `bounded` carries both markers and is the CLI's to rewrite; `empty` is the template's bare
// `<!-- GENERATED -->`, filled without judgment; `legacy` is free prose the CLI cannot split.
function splitState(line) {
  const open = line.indexOf(GENERATED_OPEN);
  if (open < 0) return { form: 'legacy', prose: line.replace(/^\*\*state:\*\*/, '') };
  const prefix = line.slice(0, open);
  const after = line.slice(open + GENERATED_OPEN.length);
  const close = after.indexOf(GENERATED_CLOSE);
  if (close >= 0) return { form: 'bounded', prefix, prose: after.slice(close + GENERATED_CLOSE.length) };
  if (after.trim() === '') return { form: 'empty', prefix, prose: '' };
  return { form: 'legacy', prose: after };
}

function planLabel(standing) {
  if (!standing || standing.state === 'missing') return 'missing';
  if (standing.state === 'complete') return 'complete';
  if (standing.state === 'paused') return `paused (phase ${standing.phase})`;
  if (standing.state === 'ready') {
    if (standing.completed === 0) return 'not started';
    return standing.total ? `in progress ${standing.completed}/${standing.total}` : `in progress (phase ${standing.phase} next)`;
  }
  return 'invalid';
}

const inProgress = (standing) => standing?.state === 'ready' && standing.completed > 0;

// Every scoped verdict in the prose, by the plan slug it judges. A slug naming none of the entry's
// plans is simply never looked up.
function verdicts(prose) {
  const found = new Map();
  for (const match of prose.matchAll(VERDICT)) found.set(match[2], match[1]);
  return found;
}

// Facts and flags for one entry, from the sources alone. Plans associated with an unclosed row (the
// slugs its Source cell stamps `Planned by`) count for pause, progress and acceptance — the only plan
// link a B-ID-only entry has — and a closed row's plans are history, not rendered.
function assess(entry, prose, sources) {
  const refs = entry.covers.split(',').map((token) => token.trim()).filter(Boolean).map(coverRef);
  const facts = [];
  const missing = [];
  const rows = [];
  const plans = [];
  const covered = [];
  const coveredPlans = new Set();
  let settled = refs.length > 0;
  let epics = 0;
  for (const ref of refs) {
    if (ref.kind === 'plan') {
      const standing = sources.plans.get(ref.path) ?? null;
      if (!standing) { facts.push(`plan ${ref.path} missing`); missing.push(`plan ${ref.path} not found`); settled = false; continue; }
      coveredPlans.add(standing.slug);
      plans.push(standing);
      covered.push(standing);
      facts.push(`plan ${standing.slug} ${planLabel(standing)}`);
      if (standing.state === 'invalid') missing.push(`plan ${ref.path} invalid`);
      if (standing.state !== 'complete') settled = false;
    }
  }
  for (const ref of refs) {
    if (ref.kind === 'row') {
      const row = sources.rows.get(ref.id);
      if (!row) { facts.push(`${ref.id} not found`); missing.push(`${ref.id} not found`); settled = false; continue; }
      const branch = sources.planned.get(ref.id) ?? null;
      const status = branch ? 'Planned' : row.status;
      facts.push(`${ref.id} ${branch ? `Planned (on ${branch})` : status}${row.pri ? ` [${row.pri}]` : ''}`);
      if (!SETTLED.has(status)) settled = false;
      const associated = [];
      if (UNCLOSED.has(status)) {
        for (const slug of row.plans) {
          if (coveredPlans.has(slug)) { associated.push(plans.find((plan) => plan.slug === slug)); continue; }
          const standing = sources.plans.get(slug) ?? { slug, state: 'missing' };
          associated.push(standing);
          plans.push(standing);
          coveredPlans.add(slug);
          facts.push(`plan ${slug} ${planLabel(standing)}${standing.branch ? ` (on ${standing.branch})` : ''}`);
        }
      }
      rows.push({ id: ref.id, status, associated });
    } else if (ref.kind === 'epic') {
      epics += 1;
      const status = sources.epics.get(ref.slug);
      if (status === undefined) { facts.push(`epic ${ref.slug} not found`); missing.push(`epic:${ref.slug} not found`); settled = false; continue; }
      facts.push(`epic ${ref.slug} ${status ?? 'no status'}`);
      if (!SETTLED.has(String(status ?? '').split(/\s/)[0])) settled = false;
    } else if (ref.kind === 'other') {
      facts.push(`${ref.text} unrecognized`);
      missing.push(`${ref.text} not recognized`);
      settled = false;
    }
  }
  const complete = (plan) => plan?.state === 'complete';
  const planOnly = rows.length === 0 && epics === 0 && covered.length > 0;
  // The plans whose completion owes an acceptance assessment: for each unclosed row, the complete
  // covered plans and that row's complete associated plans; for a plan-only entry whose plans are all
  // complete, its covered plans.
  const concerned = [];
  const concern = (plan) => { if (complete(plan) && !concerned.includes(plan.slug)) concerned.push(plan.slug); };
  for (const row of rows) {
    if (!UNCLOSED.has(row.status)) continue;
    covered.forEach(concern);
    row.associated.forEach(concern);
  }
  if (planOnly && covered.every(complete)) covered.forEach(concern);
  const judged = verdicts(prose);
  const pending = concerned.filter((slug) => !judged.has(slug));
  const accepted = (plan) => ['met', 'evidenced'].includes(judged.get(plan.slug));
  const done = settled && (rows.length + epics > 0 || (planOnly && covered.every(accepted)));
  return {
    facts, missing, done, pending,
    needsDecision: rows.some((row) => row.status === 'Needs-decision'),
    paused: plans.some((plan) => plan.state === 'paused'),
    inFlight: plans.some(inProgress),
    planned: rows.some((row) => row.status === 'Planned'),
    ids: rows.map((row) => row.id),
  };
}

const needsOf = (entry) => entry.needs.split(/[,\s]+/).map((slug) => slug.trim()).filter(Boolean);

function shippedSlugs(lines) {
  const slugs = new Set();
  let inShipped = false;
  for (const line of lines) {
    if (/^## /.test(line)) { inShipped = /^## Shipped\s*$/.test(line); continue; }
    const match = inShipped && line.match(/^- \d{4}-\d{2}-\d{2} · (\S+)/);
    if (match) slugs.add(match[1]);
  }
  return slugs;
}

// New Shipped lines go at the top of the section, below its comment lines, in queue order; then only
// the five newest Shipped lines are kept. An absent section is created at the end of the file.
function addShipped(lines, added) {
  if (added.length === 0) return;
  let at = lines.findIndex((line) => /^## Shipped\s*$/.test(line));
  if (at < 0) {
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    lines.push('', '## Shipped', '<!-- Newest first, five done entries kept. -->', '');
    at = lines.length - 3;
  }
  let insert = at + 1;
  while (insert < lines.length && /^\s*<!--.*-->\s*$/.test(lines[insert])) insert += 1;
  lines.splice(insert, 0, ...added);
  let kept = 0;
  for (let index = insert; index < lines.length && !/^#{1,2} /.test(lines[index]);) {
    if (SHIPPED_LINE.test(lines[index])) {
      kept += 1;
      if (kept > SHIPPED_KEPT) { lines.splice(index, 1); continue; }
    }
    index += 1;
  }
}

export function refreshRoadmap(text, sources, { date }) {
  const parsed = parseRoadmap(text);
  if (parsed.horizons === 0) {
    throw new Error('docs/ROADMAP.md has no `## Now`, `## Next` or `## Later` heading — an unsupported layout is refused, never rewritten');
  }
  const lines = parsed.lines.slice();
  const shipped = shippedSlugs(parsed.lines);
  const bySlug = new Map(parsed.entries.map((entry, index) => [entry.slug, { entry, index }]));
  const assessed = parsed.entries.map((entry) => {
    const state = entry.stateLine === null ? { form: 'legacy', prose: '' } : splitState(parsed.lines[entry.stateLine]);
    return { entry, state, ...assess(entry, state.prose, sources) };
  });
  const missing = [];
  const contradictions = [];
  const judgments = [];
  for (const [index, item] of assessed.entries()) {
    const { entry } = item;
    for (const message of item.missing) missing.push({ slug: entry.slug, message });
    let waiting = false;
    for (const target of needsOf(entry)) {
      const found = bySlug.get(target);
      if (!found) {
        if (!shipped.has(target)) missing.push({ slug: entry.slug, message: `needs: ${target} not found` });
        continue;
      }
      if (!assessed[found.index].done) waiting = true;
      if (found.index > index) contradictions.push({ slug: entry.slug, message: `needs ${target}, which sits below it` });
    }
    item.rollup = item.done ? 'done'
      : item.needsDecision || waiting ? 'blocked'
        : item.state.prose.includes(PARKED) ? 'parked'
          : item.paused ? 'paused'
            : item.inFlight ? 'in flight'
              : item.planned ? 'planned'
                : 'not started';
    if (item.rollup === 'blocked' && entry.horizon === 'Now') contradictions.push({ slug: entry.slug, message: 'blocked in Now' });
    item.factsText = item.facts.length ? `${item.rollup} — ${item.facts.join('; ')}` : item.rollup;
    if (item.state.form === 'legacy') judgments.push({ slug: entry.slug, kind: 'legacy', facts: item.factsText });
    if (item.pending.length) judgments.push({ slug: entry.slug, kind: 'acceptance', plans: item.pending });
  }
  const judged = new Set(judgments.map((judgment) => judgment.slug));
  let refreshed = 0;
  for (const item of assessed) {
    if (item.state.form === 'legacy') continue;
    const next = `${item.state.prefix}${GENERATED_OPEN} ${item.factsText} ${GENERATED_CLOSE}${item.state.prose}`;
    if (lines[item.entry.stateLine] !== next) { lines[item.entry.stateLine] = next; refreshed += 1; }
  }
  const evicted = assessed.filter((item) => item.rollup === 'done' && !judged.has(item.entry.slug));
  for (const item of [...evicted].reverse()) {
    const { line, last } = item.entry;
    lines.splice(line, last - line + 1 + (lines[last + 1] === '' ? 1 : 0));
  }
  const added = evicted.map((item) => `- ${date} · ${item.entry.slug} — ${item.ids.length ? item.ids.join(', ') : item.entry.covers} (done)`);
  addShipped(lines, added);
  const rendered = lines.join('\n');
  const since = (sources.shipped?.sinceDerive ?? sources.shipped?.retained ?? 0) + evicted.length;
  const remaining = assessed.filter((item) => !evicted.includes(item));
  return {
    text: rendered,
    changed: rendered !== text,
    refreshed,
    evicted: evicted.map((item, index) => ({ slug: item.entry.slug, line: added[index] })),
    judgments,
    missing,
    contradictions,
    blocked: assessed.filter((item) => item.rollup === 'blocked').length,
    nowEmpty: !remaining.some((item) => item.entry.horizon === 'Now'),
    rederive: { shipped: since, notice: since >= REDERIVE_AT },
    subject: `roadmap: refresh state (${refreshed} refreshed, ${evicted.length} evicted)`,
    entries: remaining.map((item) => ({ slug: item.entry.slug, horizon: item.entry.horizon, rollup: item.rollup })),
  };
}
