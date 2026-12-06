import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseLedger, renderLedger } from '../../plugin/lib/releases.mjs';

// `docs/RELEASES.md` in real throwaway repositories: every commit the ledger stores is resolved by
// git and every batch is a real `git log`, so a stub would only agree with itself. The legacy fixture
// is a hand-kept ledger's shape with every project name, plan name and label genericized.
process.env.GIT_CONFIG_GLOBAL = '/dev/null';
process.env.GIT_CONFIG_SYSTEM = '/dev/null';
delete process.env.ESQ_TEST_GIT_ROOT;
delete process.env.NODE_ENV;
process.env.ESQ_TODAY = '2026-12-05';

const BIN = fileURLToPath(new URL('../../plugin/bin/esq', import.meta.url));
const LEGACY = fileURLToPath(new URL('./fixtures/releases/legacy-ledger.md', import.meta.url));
const LEDGER = 'docs/RELEASES.md';

function git(root, args, env = {}) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } }).trim();
}

async function commitFile(root, file, message, day) {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), `${message}\n`, { flag: 'a' });
  git(root, ['add', '-A']);
  const stamp = `2026-11-${String(day).padStart(2, '0')}T12:00:00Z`;
  git(root, ['commit', '-q', '-m', message], { GIT_AUTHOR_DATE: stamp, GIT_COMMITTER_DATE: stamp });
  return git(root, ['rev-parse', 'HEAD']);
}

// A history whose commits stand for the fixture's: A (App Store live), C, D (1.2.13), E (Play live),
// F (backend only), G (App Store 1.2.14), H (1.2.15), then I and a merged side branch J.
async function repo() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-releases-'));
  git(root, ['init', '-q', '-b', 'main']);
  git(root, ['config', 'user.email', 'test@example.invalid']);
  git(root, ['config', 'user.name', 'Test']);
  const c = {};
  c.root = await commitFile(root, 'README.md', 'chore: start', 1);
  c.A = await commitFile(root, 'frontend/a.ts', 'feat: a', 2);
  c.B = await commitFile(root, 'frontend/b.ts', 'feat: b', 3);
  c.C = await commitFile(root, 'frontend/c.ts', 'fix: c', 4);
  c.D = await commitFile(root, 'frontend/d.ts', 'feat: d', 5);
  c.E = await commitFile(root, 'frontend/e.ts', 'feat: e', 6);
  c.F = await commitFile(root, 'backend/f.ts', 'chore: backend only', 7);
  c.G = await commitFile(root, 'shell/g.json', 'feat: g', 8);
  c.H = await commitFile(root, 'frontend/h.ts', 'feat: h', 9);
  c.I = await commitFile(root, 'frontend/i.ts', 'feat: i', 10);
  git(root, ['checkout', '-q', '-b', 'side']);
  c.J = await commitFile(root, 'frontend/j.ts', 'feat: j', 11);
  git(root, ['checkout', '-q', 'main']);
  git(root, ['merge', '-q', '--no-ff', '-m', 'merge: side', 'side'], { GIT_AUTHOR_DATE: '2026-11-12T12:00:00Z', GIT_COMMITTER_DATE: '2026-11-12T12:00:00Z' });
  c.merge = git(root, ['rev-parse', 'HEAD']);
  return { root, c };
}

const CONFIG = {
  stores: ['play', 'app-store'],
  bundledPaths: ['frontend/', 'shell/'],
  holdPaths: ['backend/'],
  versionFile: 'shell/package.json',
  build: { play: 'gh workflow run android.yml --ref {ref}', 'app-store': 'gh workflow run ios.yml --ref {ref}' },
  locales: { play: ['fr-CA', 'en-CA', 'en-US'], 'app-store': ['fr-CA', 'en-US'] },
};

async function imported() {
  const { root, c } = await repo();
  assert.equal((await releaseInit(root, JSON.stringify(CONFIG))).initialized, true);
  const legacy = (await readFile(LEGACY, 'utf8')).replace(/\{\{([A-J])\}\}/g, (_, key) => c[key].slice(0, 8));
  await writeFile(path.join(root, 'legacy.md'), legacy);
  const result = await releaseImport(root, 'legacy.md');
  assert.equal(result.imported, true, result.reason);
  return { root, c };
}

const ledgerText = (root) => readFile(path.join(root, LEDGER), 'utf8');
const short = (oid) => oid.slice(0, 12);

function cli(root, ...args) {
  const result = spawnSync(process.execPath, [BIN, ...args], { cwd: root, encoding: 'utf8' });
  return { status: result.status, json: result.stdout ? JSON.parse(result.stdout) : null, stderr: result.stderr };
}

// ── Task 1.1: parse and render ────────────────────────────────────────────────────────────────

test('a rendered ledger parses back to the same data, and a bad cell is named', () => {
  const ledger = {
    stores: ['play', 'app-store'], bundledPaths: ['frontend/'], holdPaths: [], versionFile: null,
    build: { play: 'make aab | tee log' }, notes: 'docs/releases/<version>.md',
    locales: { play: ['fr-CA', 'en-CA'], 'app-store': ['en-US'] },
    versions: { play: [{ version: '1.0.0', build: '7', commit: 'abcdef123456', state: 'live', history: [{ state: 'live', date: '2026-11-01' }] }], 'app-store': [] },
    owed: [{ id: 'S-abc123', check: 'a | piped check', stores: ['play'], plan: 'docs/plans/x.md', step: '2', resume: '/esq:land docs/plans/x.md --from 3' }],
    settled: [],
  };
  const text = renderLedger(ledger);
  const { ledger: parsed, errors } = parseLedger(text);
  assert.deepEqual(errors, []);
  assert.deepEqual(parsed, ledger);
  assert.equal(renderLedger(parsed), text);
  const broken = text.replace('| live |', '| shipped |').replace('fr-CA (default)', 'fr (default)');
  const found = parseLedger(broken).errors.join('\n');
  assert.match(found, /State `shipped` is not one of/);
  assert.match(found, /locale `fr` is not one of Google Play's listing codes \(list as of 2026-12-05\) — Google Play spells it fr-CA or fr-FR/);
  assert.match(parseLedger(text.replace('**Stores:** play, app-store', '**Stores:** play, amazon')).errors.join('\n'), /unknown store `amazon`/);
});
