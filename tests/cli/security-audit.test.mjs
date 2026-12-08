import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { reviewAuditScope } from '../../plugin/lib/cli.mjs';

// Real git, in throwaway repositories: what `esq review audit-scope` answers is which commit an audit
// pins and which paths differ from it — questions about git's own state that a stub would only echo.
// Every expectation is stated from the fixture's own commits and writes, never from a second call.
process.env.GIT_CONFIG_GLOBAL = '/dev/null';
process.env.GIT_CONFIG_SYSTEM = '/dev/null';
delete process.env.ESQ_TEST_GIT_ROOT;

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

const HEADER = [
  '# Backlog',
  '',
  '| ID | Date | Type | Concern | Layer | Pri | Rank | Summary | Source | Epic | Version | Status |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
];

const row = (id, summary, source, status) => `| ${id} | 2026-12-08 | ☑️ todo | security | app |  |  | ${summary} | ${source} |  |  | ${status} |`;

async function repo(rows = []) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-audit-scope-'));
  await mkdir(path.join(root, 'docs'), { recursive: true });
  await mkdir(path.join(root, 'src/api'), { recursive: true });
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.email', 'test@example.invalid');
  git(root, 'config', 'user.name', 'Test');
  await writeFile(path.join(root, 'src/api/app.js'), 'export const one = 1;\n');
  await writeFile(path.join(root, 'docs/BACKLOG.md'), `${[...HEADER, ...rows].join('\n')}\n`);
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'seed');
  return { root, head: git(root, 'rev-parse', 'HEAD') };
}

test('a clean tree pins HEAD, names no dirty path, and has nothing to resume', async () => {
  const { root, head } = await repo();
  assert.deepEqual(await reviewAuditScope(root), { head, dirty: { count: 0, paths: [] }, resume: [] });
});

test('a modified tracked file and an untracked one are both named as not audited', async () => {
  const { root, head } = await repo();
  await writeFile(path.join(root, 'src/api/app.js'), 'export const one = 2;\n');
  await writeFile(path.join(root, 'src/api/new file.js'), 'export const two = 2;\n');
  const scope = await reviewAuditScope(root);
  assert.equal(scope.head, head, 'the pinned commit is HEAD, not the working tree');
  assert.deepEqual(scope.dirty, { count: 2, paths: ['src/api/app.js', 'src/api/new file.js'] });
});

test('only an Open row with the audit source and the resume prefix is resumed, its tokens split', async () => {
  const audited = '0123456789abcdef0123456789abcdef01234567';
  const { root } = await repo([
    row('B-001', 'Security audit — not yet covered: routes:src/api/admin, webhooks, uploads', `review: audit@${audited}`, 'Open'),
    row('B-002', 'Security audit — not yet covered: jobs', `review: audit@${audited}`, 'Done'),
    row('B-003', 'Security audit — not yet covered: outbound', 'review: 2026-12-08-other', 'Open'),
    row('B-004', 'An unrelated finding', `review: audit@${audited}`, 'Open'),
    row('B-005', 'Security audit — not yet covered: outbound', `review: audit@${audited} · Planned by other-plan`, 'Planned'),
  ]);
  const scope = await reviewAuditScope(root);
  assert.deepEqual(scope.resume, [{ id: 'B-001', audited, groups: ['routes:src/api/admin', 'webhooks', 'uploads'] }]);
});

test('a repository with no backlog resumes nothing, and a directory outside git is refused', async () => {
  const { root } = await repo();
  git(root, 'rm', '-q', 'docs/BACKLOG.md');
  git(root, 'commit', '-q', '-m', 'drop backlog');
  assert.deepEqual((await reviewAuditScope(root)).resume, []);
  const outside = await mkdtemp(path.join(os.tmpdir(), 'esq-audit-scope-bare-'));
  await assert.rejects(reviewAuditScope(outside), /git could not be read here/);
});

test('a status past Node\'s default 1 MiB buffer still pins the tree and counts every untracked path', async () => {
  const { root } = await repo();
  const dir = path.join(root, 'node_modules', 'a-package-with-a-long-enough-directory-name', 'dist');
  await mkdir(dir, { recursive: true });
  const files = 20000;
  for (let index = 0; index < files; index += 1) await writeFile(path.join(dir, `module-${index}.js`), '');
  const scope = await reviewAuditScope(root);
  assert.equal(scope.dirty.count, files);
  assert.equal(scope.dirty.paths.length, 20);
});
