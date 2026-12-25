import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { formatRow } from '../../plugin/lib/markdown.mjs';

const run = promisify(execFile);
const bin = fileURLToPath(new URL('../../plugin/bin/esq', import.meta.url));
const header = ['ID', 'Date', 'Type', 'Concern', 'Layer', 'Pri', 'Rank', 'Summary', 'Source', 'Epic', 'Version', 'Status'];
const row = (id, { status = 'Open', source = 'review: topic', epic = '', summary = `row ${id}`, type = '🐛 bug' } = {}) =>
  [id, '2026-12-24', type, 'user', 'app', 'med?', '', summary, source, epic, '', status];
const table = (rows) => '# Backlog\n\n' + [header, header.map(() => '---'), ...rows].map(formatRow).join('\n') + '\n';

async function repo(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-added-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const env = { ...process.env, NODE_ENV: '', ESQ_TEST_GIT_ROOT: '', CLAUDE_CONFIG_DIR: path.join(root, '.git', 'config-dir') };
  const git = (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  execFileSync('git', ['init', '--quiet', '-b', 'main', root], { env });
  const file = path.join(root, 'docs/BACKLOG.md');
  const put = async (relative, text) => {
    await mkdir(path.dirname(path.join(root, relative)), { recursive: true });
    await writeFile(path.join(root, relative), text);
  };
  const ledger = (rows) => put('docs/BACKLOG.md', table(rows));
  const commit = (message) => { git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', message); return git('rev-parse', 'HEAD'); };
  const exec = (...args) => run(process.execPath, [bin, 'backlog', 'added', ...args], { cwd: root, env, timeout: 10000 });
  const added = async (since) => JSON.parse((await exec('--since', since)).stdout);
  const refused = (args, pattern) => assert.rejects(exec(...args), (error) => {
    assert.equal(error.code, 2);
    assert.match(JSON.parse(error.stderr).error, pattern);
    return true;
  });
  return { root, file, git, put, ledger, commit, added, refused };
}

const ids = (answer) => answer.rows.map((item) => item.id);

test('rows filed since the commit are returned, committed or not, and the ledger is untouched', async (t) => {
  const { file, git, ledger, commit, added } = await repo(t);
  await ledger([row('B-001'), row('B-002')]);
  const since = commit('start');
  // B-001 only changes summary and status: it was there, so it is not new.
  const later = [row('B-001', { summary: 'reworded', status: 'Needs-decision' }), row('B-002'), row('B-003', { source: 'build: topic Phase 1' })];
  await ledger(later);
  commit('backlog: file B-003');
  await ledger([...later, row('B-004', { status: 'Needs-decision' }), row('B-005', { status: 'Done' }), row('B-006', { status: 'Dropped' })]);
  const before = await readFile(file, 'utf8');
  const status = git('status', '--porcelain');

  const answer = await added(since.slice(0, 8));
  assert.equal(answer.since, since, 'a short hash comes back whole');
  assert.deepEqual(answer.rows, [
    { id: 'B-003', type: '🐛 bug', concern: 'user', summary: 'row B-003', source: 'build: topic Phase 1', status: 'Open', entry: null, carriedBy: null },
    { id: 'B-004', type: '🐛 bug', concern: 'user', summary: 'row B-004', source: 'review: topic', status: 'Needs-decision', entry: null, carriedBy: null },
  ]);
  assert.equal(await readFile(file, 'utf8'), before);
  assert.equal(git('status', '--porcelain'), status);
});

test('a new row names the entry covering it, directly or through its epic, and the plan carrying it', async (t) => {
  const { git, put, ledger, commit, added } = await repo(t);
  await ledger([row('B-001')]);
  const since = commit('start');
  const rows = [row('B-001'), row('B-002'), row('B-003', { epic: 'imports' }), row('B-004'), row('B-005', { status: 'Planned', source: 'manual · Planned by local' }), row('B-006')];
  await ledger(rows);
  await put('docs/ROADMAP.md', '# Roadmap\n\n## Now\n\n### direct\n**covers:** B-001, B-002\n**why now:** x\n\n## Next\n\n## Later\n\n### theme\n**covers:** epic:imports\n**why now:** y\n\n## Shipped\n');
  commit('backlog: file the rest');
  // Two plans on one unmerged branch: the slug is the one the row names, not the branch's first plan.
  git('switch', '-q', '-c', 'esq/topic');
  const plan = '# Topic\n\n**Branch:** esq/topic\n\n**Origin:** main\n\n## Phases\n\n### Phase 1 — one\n- task\n\n## Execution log\n';
  await put('docs/plans/2026-12-24-first.md', plan);
  await put('docs/plans/2026-12-24-topic.md', plan);
  await ledger(rows.map((cells) => (cells[0] === 'B-004' ? row('B-004', { status: 'Planned', source: 'review: topic · Planned by topic' }) : cells)));
  commit('plan: topic');
  git('switch', '-q', 'main');

  const answer = await added(since);
  assert.deepEqual(answer.rows.map((item) => [item.id, item.status, item.entry, item.carriedBy]), [
    ['B-002', 'Open', 'direct', null],
    ['B-003', 'Open', 'theme', null],
    ['B-004', 'Open', null, 'topic'],
    ['B-005', 'Planned', null, 'local'],
    ['B-006', 'Open', null, null],
  ]);
});

test('no ledger at the commit makes every row new, and no ledger now answers none', async (t) => {
  const { file, ledger, commit, added } = await repo(t);
  const since = commit('empty');
  assert.deepEqual(await added(since), { since, rows: [] });
  await ledger([row('B-001'), row('B-002')]);
  const filed = commit('backlog: first rows');
  assert.deepEqual(ids(await added(since)), ['B-001', 'B-002']);
  await rm(file);
  assert.deepEqual((await added(filed)).rows, []);
});

test('an old ledger past the default git output buffer is still read', async (t) => {
  const { ledger, commit, added } = await repo(t);
  const big = row('B-001', { summary: 'x'.repeat(1_200_000) });
  await ledger([big]);
  const since = commit('start');
  await ledger([big, row('B-002')]);
  assert.deepEqual(ids(await added(since)), ['B-002']);
});

test('every unusable argument or ledger is refused with exit 2', async (t) => {
  const { git, put, ledger, commit, refused } = await repo(t);
  await put('docs/BACKLOG.md', '# Backlog\n\nno table\n');
  const broken = commit('broken ledger');
  await ledger([row('B-001')]);
  const head = commit('start');
  git('switch', '-q', '-c', 'side');
  const side = commit('side work');
  git('switch', '-q', 'main');

  const usage = /^usage: esq backlog added --since <commit>$/;
  await refused([], usage);
  await refused(['--since'], usage);
  await refused(['--since', head, 'extra'], usage);
  await refused(['--since', head, '--json', 'x'], usage);
  await refused(['--since', 'nowhere'], /`nowhere` does not resolve to a commit/);
  await refused(['--since', '--all'], /`--all` does not resolve to a commit/);
  await refused(['--since', side], /is not an ancestor of HEAD/);
  await refused(['--since', broken], /at [0-9a-f]{7} will not parse/);
  await put('docs/BACKLOG.md', '# Backlog\n\nno table\n');
  await refused(['--since', head], /docs\/BACKLOG\.md will not parse/);
});
