import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { roadmapRefresh } from '../../plugin/lib/cli.mjs';

// Real git, in throwaway repositories: the in-flight override reads other branches, and the re-derive
// count reads the derive commit, so a stub would prove only that it agrees with itself.
process.env.GIT_CONFIG_GLOBAL = '/dev/null';
process.env.GIT_CONFIG_SYSTEM = '/dev/null';
delete process.env.ESQ_TEST_GIT_ROOT;

const ESQ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../plugin/bin/esq');
const DATE = '2026-12-06';
const OPEN = '<!-- GENERATED -->';
const CLOSE = '<!-- /GENERATED -->';

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function backlog(rows) {
  const lines = rows.map(([id, status, pri = 'med', source = 'test']) => `| ${id} | 2026-01-01 | bug | ${pri} | row ${id} | ${source} | ${status} |`);
  return ['# Backlog', '', '| ID | Date | Type | Pri | Summary | Source | Status |', '|---|---|---|---|---|---|---|', ...lines, ''].join('\n');
}

// A plan with `phases` phases, `completed` of them logged complete, and optionally the next one paused.
function plan(slug, { phases = 2, completed = 0, paused = false } = {}) {
  const body = [`# ${slug}`, '', `**Branch:** esq/${slug}`, '', '**Origin:** main', '', '## Phases', ''];
  for (let number = 1; number <= phases; number += 1) body.push(`### Phase ${number} — step ${number}`, '- work', '');
  body.push('## Execution log', '');
  for (let number = 1; number <= completed; number += 1) body.push(`### Phase ${number} — completed 2026-01-0${number}`, '', '**What got built:** it.', '');
  if (paused) body.push(`### Phase ${completed + 1} — ⏸ awaiting manual verification (2026-01-09)`, '', '**What got built:** it.', '');
  return body.join('\n');
}

function entry(slug, covers, state = OPEN, extra = []) {
  return [`### ${slug}`, `**covers:** ${covers}`, `**why now:** because ${slug}`, ...extra, `**state:** ${state}`, ''].join('\n');
}

function roadmapText({ now = [], next = [], later = [], shipped = null }) {
  const parts = ['# Roadmap', '', '<!-- header comment -->', '', '**Lens:** user value first — 2026-01-01', '**Tiers:** user:hi · bug:med', '', '## Now', '', ...now, '## Next', '', ...next, '## Later', '', ...later];
  if (shipped !== null) parts.push('## Shipped', '<!-- Newest first, five done entries kept. -->', ...shipped, '');
  return parts.join('\n');
}

async function repo({ roadmap, rows = [], plans = {}, epics = {}, subject = 'seed' }) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-roadmap-refresh-'));
  await mkdir(path.join(root, 'docs/plans'), { recursive: true });
  await mkdir(path.join(root, 'docs/epics'), { recursive: true });
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.email', 'test@example.invalid');
  git(root, 'config', 'user.name', 'Test');
  await writeFile(path.join(root, 'docs/ROADMAP.md'), roadmap);
  await writeFile(path.join(root, 'docs/BACKLOG.md'), backlog(rows));
  for (const [slug, text] of Object.entries(plans)) await writeFile(path.join(root, `docs/plans/2026-01-01-${slug}.md`), text);
  for (const [slug, status] of Object.entries(epics)) await writeFile(path.join(root, `docs/epics/${slug}.md`), `# ${slug}\n\n**Status:** ${status}\n`);
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', subject);
  return root;
}

const read = (root) => readFile(path.join(root, 'docs/ROADMAP.md'), 'utf8');
const stateLine = (text, slug) => {
  const lines = text.split('\n');
  const at = lines.indexOf(`### ${slug}`);
  return lines.slice(at).find((line) => line.startsWith('**state:**'));
};
const facts = (text, slug) => stateLine(text, slug).split(OPEN)[1].split(CLOSE)[0].trim();

test('mixed covers render one fact per reference and roll up in flight', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [entry('mixed', 'B-001, docs/plans/2026-01-01-alpha.md, epic:core')] }),
    rows: [['B-001', 'Open', 'hi']],
    plans: { alpha: plan('alpha', { completed: 1 }) },
    epics: { core: 'Active' },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(facts(await read(root), 'mixed'), 'in flight — plan alpha in progress 1/2; B-001 Open [hi]; epic core Active');
  assert.deepEqual(answer.judgments, []);
  assert.equal(answer.refreshed, 1);
  assert.equal(answer.written, true);
});

test('a row planned on another branch renders Planned (on <branch>) over the local Open', async () => {
  const root = await repo({ roadmap: roadmapText({ now: [entry('remote', 'B-002')] }), rows: [['B-002', 'Open']] });
  git(root, 'checkout', '-q', '-b', 'esq/remote-plan');
  await writeFile(path.join(root, 'docs/plans/2026-01-02-remote-plan.md'), plan('remote-plan').replace('esq/remote-plan', 'esq/remote-plan'));
  await writeFile(path.join(root, 'docs/BACKLOG.md'), backlog([['B-002', 'Planned', 'med', 'test · Planned by remote-plan']]));
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'plan: remote-plan');
  git(root, 'checkout', '-q', 'main');
  await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(facts(await read(root), 'remote'), 'planned — B-002 Planned (on esq/remote-plan) [med]');
});

test('a paused plan rolls the entry up paused', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [entry('halted', 'docs/plans/2026-01-01-beta.md')] }),
    plans: { beta: plan('beta', { completed: 1, paused: true }) },
  });
  await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(facts(await read(root), 'halted'), 'paused — plan beta paused (phase 2)');
});

test('an active epic keeps an entry with only Done rows open', async () => {
  const root = await repo({
    roadmap: roadmapText({ next: [entry('epic-held', 'B-003, epic:core')] }),
    rows: [['B-003', 'Done']],
    epics: { core: 'Active' },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.evicted, []);
  assert.equal(facts(await read(root), 'epic-held'), 'not started — B-003 Done [med]; epic core Active');
});

test('an unknown B-ID and a dangling needs are retained and reported', async () => {
  const root = await repo({ roadmap: roadmapText({ now: [entry('ghost', 'B-404', OPEN, ['**needs:** nowhere'])] }), rows: [] });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  const text = await read(root);
  assert.ok(text.includes('### ghost'));
  assert.ok(text.includes('**needs:** nowhere'));
  assert.deepEqual(answer.missing.map((item) => item.message), ['B-404 not found', 'needs: nowhere not found']);
  assert.equal(facts(text, 'ghost'), 'not started — B-404 not found');
});

test('a needs target rolled up done in the same pass no longer blocks; one still open does', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [entry('first', 'B-010'), entry('second', 'B-011', OPEN, ['**needs:** first']), entry('third', 'B-012', OPEN, ['**needs:** second'])] }),
    rows: [['B-010', 'Done'], ['B-011', 'Open'], ['B-012', 'Open']],
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  const text = await read(root);
  assert.deepEqual(answer.evicted.map((item) => item.slug), ['first']);
  assert.ok(!text.includes('### first'));
  assert.equal(facts(text, 'second'), 'not started — B-011 Open [med]');
  assert.equal(facts(text, 'third'), 'blocked — B-012 Open [med]');
  assert.equal(answer.blocked, 1);
  assert.deepEqual(answer.contradictions, [{ slug: 'third', message: 'blocked in Now' }]);
});

test('a complete plan with an open row is an acceptance judgment, never evicted, raised again until a verdict is written', async () => {
  const roadmap = roadmapText({ now: [entry('accept', 'B-020, docs/plans/2026-01-01-gamma.md')] });
  const root = await repo({ roadmap, rows: [['B-020', 'Open']], plans: { gamma: plan('gamma', { completed: 2 }) } });
  for (let run = 0; run < 2; run += 1) {
    const answer = await roadmapRefresh(root, { write: true, date: DATE });
    assert.deepEqual(answer.judgments, [{ slug: 'accept', kind: 'acceptance', plans: ['gamma'] }]);
    assert.deepEqual(answer.evicted, []);
    assert.ok((await read(root)).includes('### accept'));
  }
});

test('an acceptance verdict in the prose settles the judgment, and a Pri-only change does not reopen it', async () => {
  const prose = 'acceptance unproved (gamma): no recurrence recorded.';
  const state = `${OPEN} stale ${CLOSE} ${prose}`;
  const root = await repo({
    roadmap: roadmapText({ now: [entry('verdict', 'B-021, docs/plans/2026-01-01-gamma.md', state)] }),
    rows: [['B-021', 'Open', 'med']],
    plans: { gamma: plan('gamma', { completed: 2 }) },
  });
  let answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, []);
  assert.ok(stateLine(await read(root), 'verdict').endsWith(`${CLOSE} ${prose}`));
  await writeFile(path.join(root, 'docs/BACKLOG.md'), backlog([['B-021', 'Open', 'hi']]));
  answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, []);
  const line = stateLine(await read(root), 'verdict');
  assert.ok(line.includes('B-021 Open [hi]'));
  assert.ok(line.endsWith(`${CLOSE} ${prose}`));
});

test('a B-ID-only entry whose row Source names a complete local plan is an acceptance judgment', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [entry('linked', 'B-022')] }),
    rows: [['B-022', 'Planned', 'med', 'review · Planned by delta']],
    plans: { delta: plan('delta', { completed: 2 }) },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, [{ slug: 'linked', kind: 'acceptance', plans: ['delta'] }]);
  assert.equal(facts(await read(root), 'linked'), 'planned — B-022 Planned [med]; plan delta complete');
});

test('a plan-only cover just completed is an acceptance judgment and is not done', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [entry('plan-only', 'docs/plans/2026-01-01-eps.md')] }),
    plans: { eps: plan('eps', { completed: 2 }) },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, [{ slug: 'plan-only', kind: 'acceptance', plans: ['eps'] }]);
  assert.deepEqual(answer.evicted, []);
  assert.equal(answer.entries[0].rollup, 'not started');
});

test('a verdict on one item\'s plan does not settle a second item\'s plan completing later', async () => {
  const state = `${OPEN} stale ${CLOSE} acceptance unproved (alpha): no recurrence recorded.`;
  const root = await repo({
    roadmap: roadmapText({ now: [entry('pair', 'B-080, B-081', state)] }),
    rows: [['B-080', 'Planned', 'med', 'review · Planned by alpha'], ['B-081', 'Planned', 'med', 'review · Planned by beta']],
    plans: { alpha: plan('alpha', { completed: 2 }), beta: plan('beta', { completed: 2 }) },
  });
  for (let run = 0; run < 2; run += 1) {
    const answer = await roadmapRefresh(root, { write: true, date: DATE });
    assert.deepEqual(answer.judgments, [{ slug: 'pair', kind: 'acceptance', plans: ['beta'] }]);
    assert.deepEqual(answer.evicted, []);
    assert.ok((await read(root)).includes('### pair'));
  }
});

test('a follow-up plan on a row whose first plan is unmet raises the judgment again, naming the follow-up', async () => {
  const state = `${OPEN} stale ${CLOSE} plan complete; acceptance unmet (alpha): the crash still recurs.`;
  const root = await repo({
    roadmap: roadmapText({ now: [entry('again', 'B-082', state)] }),
    rows: [['B-082', 'Planned', 'med', 'review · Planned by alpha · Planned by alpha-fixes']],
    plans: { alpha: plan('alpha', { completed: 2 }), 'alpha-fixes': plan('alpha-fixes', { completed: 1, phases: 1 }) },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, [{ slug: 'again', kind: 'acceptance', plans: ['alpha-fixes'] }]);
});

test('an unscoped verdict settles nothing: the judgment names the complete plan', async () => {
  const state = `${OPEN} stale ${CLOSE} acceptance unproved: no recurrence recorded.`;
  const root = await repo({
    roadmap: roadmapText({ now: [entry('bare', 'B-083, docs/plans/2026-01-01-gamma.md', state)] }),
    rows: [['B-083', 'Open']],
    plans: { gamma: plan('gamma', { completed: 2 }) },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, [{ slug: 'bare', kind: 'acceptance', plans: ['gamma'] }]);
});

test('a plan-only entry covering two plans is evicted only once both are evidenced', async () => {
  const covers = 'docs/plans/2026-01-01-eps.md, docs/plans/2026-01-01-zeta.md';
  const plans = { eps: plan('eps', { completed: 2 }), zeta: plan('zeta', { completed: 2 }) };
  const half = await repo({ roadmap: roadmapText({ now: [entry('two', covers, `${OPEN} stale ${CLOSE} acceptance evidenced (eps); backlog disposition pending`)] }), plans });
  const first = await roadmapRefresh(half, { write: true, date: DATE });
  assert.deepEqual(first.judgments, [{ slug: 'two', kind: 'acceptance', plans: ['zeta'] }]);
  assert.deepEqual(first.evicted, []);
  assert.ok((await read(half)).includes('### two'));
  const both = await repo({ roadmap: roadmapText({ now: [entry('two', covers, `${OPEN} stale ${CLOSE} acceptance evidenced (eps); acceptance met (zeta)`)] }), plans });
  const second = await roadmapRefresh(both, { write: true, date: DATE });
  assert.deepEqual(second.judgments, []);
  assert.deepEqual(second.evicted.map((item) => item.slug), ['two']);
});

test('a verdict scoped to a slug the entry does not cover settles nothing', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [entry('stray', 'docs/plans/2026-01-01-eps.md', `${OPEN} stale ${CLOSE} acceptance evidenced (2026-01-01-eps); backlog disposition pending`)] }),
    plans: { eps: plan('eps', { completed: 2 }) },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, [{ slug: 'stray', kind: 'acceptance', plans: ['eps'] }]);
  assert.deepEqual(answer.evicted, []);
});

test('a legacy line is left byte-identical and returned with the facts the CLI would write', async () => {
  const legacy = `${OPEN} B-030 Open; parked — not now; resume when asked`;
  const roadmap = roadmapText({ later: [entry('old', 'B-030', legacy)] });
  const root = await repo({ roadmap, rows: [['B-030', 'Open', 'lo?']] });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(await read(root), roadmap);
  assert.equal(answer.changed, false);
  assert.equal(answer.written, false);
  assert.deepEqual(answer.judgments, [{ slug: 'old', kind: 'legacy', facts: 'parked — B-030 Open [lo?]' }]);
});

test('an empty GENERATED line is filled with no judgment', async () => {
  const root = await repo({ roadmap: roadmapText({ next: [entry('fresh', 'B-031')] }), rows: [['B-031', 'Open']] });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, []);
  assert.equal(stateLine(await read(root), 'fresh'), `**state:** ${OPEN} not started — B-031 Open [med] ${CLOSE}`);
});

test('parked prose stays byte-identical, rolls up parked, and every durable line is untouched', async () => {
  const prose = ' parked — partner not selected; resume when the need is selected.';
  const roadmap = roadmapText({
    later: [entry('parked-one', 'B-032', `${OPEN} old facts ${CLOSE}${prose}`, ['**acceptance:** Revalidate the need first.'])],
  });
  const root = await repo({ roadmap, rows: [['B-032', 'Open', 'lo?']] });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  const text = await read(root);
  assert.equal(stateLine(text, 'parked-one'), `**state:** ${OPEN} parked — B-032 Open [lo?] ${CLOSE}${prose}`);
  assert.deepEqual(answer.entries, [{ slug: 'parked-one', horizon: 'Later', rollup: 'parked' }]);
  const before = roadmap.split('\n');
  const after = text.split('\n');
  assert.equal(after.length, before.length);
  const differing = before.map((line, index) => (line === after[index] ? null : line)).filter(Boolean);
  assert.deepEqual(differing, [`**state:** ${OPEN} old facts ${CLOSE}${prose}`]);
  for (const kept of ['**acceptance:** Revalidate the need first.', '**why now:** because parked-one', '**Lens:** user value first — 2026-01-01', '**Tiers:** user:hi · bug:med']) {
    assert.ok(after.includes(kept), kept);
  }
});

test('a plan-only cover whose acceptance is evidenced is evicted and unblocks its dependent; an unproved one is kept', async () => {
  const root = await repo({
    roadmap: roadmapText({ now: [
      entry('proven', 'docs/plans/2026-01-01-eps.md', `${OPEN} stale ${CLOSE} acceptance evidenced (eps); backlog disposition pending`),
      entry('after', 'B-060', OPEN, ['**needs:** proven']),
      entry('unproven', 'docs/plans/2026-01-01-zeta.md', `${OPEN} stale ${CLOSE} acceptance unproved (zeta): no run recorded.`),
    ] }),
    rows: [['B-060', 'Open']],
    plans: { eps: plan('eps', { completed: 2 }), zeta: plan('zeta', { completed: 2 }) },
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.deepEqual(answer.judgments, []);
  assert.deepEqual(answer.evicted.map((item) => item.slug), ['proven']);
  const text = await read(root);
  assert.ok(!text.includes('### proven'));
  assert.equal(facts(text, 'after'), 'not started — B-060 Open [med]');
  assert.equal(answer.blocked, 0);
  assert.ok(text.includes('### unproven'));
  assert.equal(answer.entries.find((item) => item.slug === 'unproven').rollup, 'not started');
});

test('seven evictions in one pass keep the five newest in queue order', async () => {
  const slugs = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'];
  const root = await repo({
    roadmap: roadmapText({ now: slugs.slice(0, 3).map((slug, index) => entry(slug, `B-04${index}`)), later: slugs.slice(3).map((slug, index) => entry(slug, `B-04${index + 3}`)), shipped: ['- 2026-01-01 · older — B-099 (done)'] }),
    rows: slugs.map((_, index) => [`B-04${index}`, 'Done']),
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(answer.evicted.length, 7);
  assert.equal(answer.nowEmpty, true);
  const text = await read(root);
  const shipped = text.split('\n').filter((line) => /^- \d{4}-/.test(line));
  assert.deepEqual(shipped, slugs.slice(0, 5).map((slug, index) => `- ${DATE} · ${slug} — B-04${index} (done)`));
  assert.ok(!/### e\d/.test(text));
});

test('a done entry with no Shipped section creates one', async () => {
  const root = await repo({ roadmap: roadmapText({ now: [entry('closed', 'B-050')] }), rows: [['B-050', 'Dropped']] });
  await roadmapRefresh(root, { write: true, date: DATE });
  assert.ok((await read(root)).endsWith(`## Shipped\n<!-- Newest first, five done entries kept. -->\n- ${DATE} · closed — B-050 (done)\n`));
});

test('seven evictions with no Shipped section create one holding the five newest', async () => {
  const slugs = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'];
  const root = await repo({
    roadmap: roadmapText({ now: slugs.map((slug, index) => entry(slug, `B-07${index}`)) }),
    rows: slugs.map((_, index) => [`B-07${index}`, 'Done']),
  });
  const answer = await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(answer.evicted.length, 7);
  const text = await read(root);
  const shipped = text.split('\n').filter((line) => /^- \d{4}-/.test(line));
  assert.deepEqual(shipped, slugs.slice(0, 5).map((slug, index) => `- ${DATE} · ${slug} — B-07${index} (done)`));
  assert.ok(text.endsWith(`## Shipped\n<!-- Newest first, five done entries kept. -->\n${shipped.join('\n')}\n`));
});

test('a second run changes nothing, writes nothing and keeps the mtime; the verb never commits', async () => {
  const root = await repo({ roadmap: roadmapText({ now: [entry('stable', 'B-060'), entry('gone', 'B-061')] }), rows: [['B-060', 'Open'], ['B-061', 'Done']] });
  const head = git(root, 'rev-parse', 'HEAD');
  const first = await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(first.changed, true);
  assert.equal(first.subject, 'roadmap: refresh state (2 refreshed, 1 evicted)');
  const file = path.join(root, 'docs/ROADMAP.md');
  const bytes = await readFile(file, 'utf8');
  const mtime = (await stat(file)).mtimeMs;
  await new Promise((resolve) => setTimeout(resolve, 20));
  const second = await roadmapRefresh(root, { write: true, date: DATE });
  assert.equal(second.changed, false);
  assert.equal(second.written, false);
  assert.equal(await readFile(file, 'utf8'), bytes);
  assert.equal((await stat(file)).mtimeMs, mtime);
  assert.equal(git(root, 'rev-parse', 'HEAD'), head);
});

test('without --write the verb is read-only', async () => {
  const roadmap = roadmapText({ now: [entry('ro', 'B-062')] });
  const root = await repo({ roadmap, rows: [['B-062', 'Done']] });
  const answer = await roadmapRefresh(root, { date: DATE });
  assert.equal(answer.changed, true);
  assert.equal(answer.written, false);
  assert.equal(await read(root), roadmap);
});

test('rederive counts sinceDerive plus evictions, with sinceDerive 0 and with it null', async () => {
  const shipped = ['- 2026-01-02 · b — B-098 (done)', '- 2026-01-01 · a — B-099 (done)'];
  const rows = [['B-070', 'Done'], ['B-071', 'Done'], ['B-072', 'Done']];
  const three = roadmapText({ now: [entry('x1', 'B-070'), entry('x2', 'B-071'), entry('x3', 'B-072')], shipped });
  const derived = await repo({ roadmap: three, rows, subject: 'roadmap: derive order (3 entries, 3 items placed)' });
  assert.deepEqual((await roadmapRefresh(derived, { date: DATE })).rederive, { shipped: 3, notice: true });
  const two = roadmapText({ now: [entry('x1', 'B-070'), entry('x2', 'B-071')], shipped });
  const derivedTwo = await repo({ roadmap: two, rows, subject: 'roadmap: derive order (2 entries, 2 items placed)' });
  assert.deepEqual((await roadmapRefresh(derivedTwo, { date: DATE })).rederive, { shipped: 2, notice: false });
  const one = roadmapText({ now: [entry('x1', 'B-070')], shipped });
  const underived = await repo({ roadmap: one, rows, subject: 'roadmap: refresh state (seed)' });
  assert.deepEqual((await roadmapRefresh(underived, { date: DATE })).rederive, { shipped: 3, notice: true });
});

test('a roadmap with no horizon heading is refused with exit 2 and left untouched', async () => {
  const roadmap = '# Roadmap\n\n## Queue\n\n### odd\n**covers:** B-001\n**state:** <!-- GENERATED -->\n';
  const root = await repo({ roadmap, rows: [['B-001', 'Done']] });
  const run = spawnSync(process.execPath, [ESQ, 'roadmap', 'refresh', '--write'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 2);
  assert.match(JSON.parse(run.stderr).error, /unsupported layout/);
  assert.equal(await read(root), roadmap);
});

test('the CLI refuses an unknown flag', async () => {
  const root = await repo({ roadmap: roadmapText({}), rows: [] });
  const run = spawnSync(process.execPath, [ESQ, 'roadmap', 'refresh', '--commit'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 2);
  assert.match(JSON.parse(run.stderr).error, /usage: esq roadmap refresh/);
});
