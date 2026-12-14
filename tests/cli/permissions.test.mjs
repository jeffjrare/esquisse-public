import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Real directories, a real git repository and the real binary, no stubs: `esq permissions check`
// answers a question about the user's settings files, so each test builds its own HOME, managed-settings
// directory and project, and passes an explicit environment — nothing is read from the machine's own
// ~/.claude or /etc/claude-code.

const BIN = fileURLToPath(new URL('../../plugin/bin/esq', import.meta.url));
const FIXTURES = fileURLToPath(new URL('./fixtures/permissions/', import.meta.url));
const PLAN = 'docs/plans/fixture.md';

async function sandbox() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-permissions-'));
  const home = path.join(root, 'home');
  const managed = path.join(root, 'managed');
  const work = path.join(root, 'work');
  for (const dir of [home, managed, path.join(work, 'docs/plans'), path.join(work, '.claude')]) await mkdir(dir, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: work });
  await copyFile(path.join(FIXTURES, 'plan.md'), path.join(work, PLAN));
  const env = { PATH: process.env.PATH, HOME: home, NODE_ENV: 'test', ESQ_TEST_MANAGED_DIR: managed };
  const check = (plans = [PLAN]) => JSON.parse(execFileSync(process.execPath, [BIN, 'permissions', 'check', ...plans], { cwd: work, encoding: 'utf8', env }));
  const allow = (plans = [PLAN]) => JSON.parse(execFileSync(process.execPath, [BIN, 'permissions', 'allow', ...plans], { cwd: work, encoding: 'utf8', env }));
  const settings = async (scope, value) => {
    const file = {
      local: path.join(work, '.claude/settings.local.json'),
      project: path.join(work, '.claude/settings.json'),
      user: path.join(home, '.claude/settings.json'),
      managed: path.join(managed, 'managed-settings.json')
    }[scope];
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, typeof value === 'string' ? value : JSON.stringify(value));
  };
  return { root, home, managed, work, env, check, allow, settings, cleanup: () => rm(root, { recursive: true, force: true }) };
}

const row = (answer, command) => answer.commands.find((entry) => entry.command === command);

// Every file under a directory, with its bytes: the "nothing written anywhere" check compares two.
async function snapshot(dir) {
  const out = [];
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) { out.push(`${path.relative(dir, full)}/`); await walk(full); }
      else out.push(`${path.relative(dir, full)}:${(await readFile(full)).toString('base64')}`);
    }
  }
  await walk(dir);
  return out.sort();
}

function assertNoBlanket(answer) {
  for (const rule of answer.rules) assert.ok(!['Bash', 'Bash(*)', 'Bash(git *)', 'Bash(git:*)'].includes(rule), `blanket rule handed out: ${rule}`);
}

test('an exact allow covers its command, and the uncovered rest is listed with its exact rule', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(pnpm test src/a.test.ts)', 'Bash(git commit *)'] } });
    const answer = box.check();
    assert.equal(row(answer, 'pnpm test src/a.test.ts').status, 'covered');
    assert.equal(row(answer, 'git commit').status, 'covered');
    assert.equal(row(answer, 'pnpm test').status, 'asks');
    assert.ok(answer.rules.includes('Bash(pnpm test)'));
    assert.ok(!answer.rules.includes('Bash(git commit *)'));
    assert.ok(answer.rules.includes('Bash(git add *)'));
    assert.equal(row(answer, 'esq').status, 'covered');
    assert.equal(answer.mode.value, 'default');
    assert.equal(answer.mode.source, 'assumed');
    assert.equal(answer.verdict, 'asks');
    assert.equal(answer.asks, answer.commands.filter((entry) => entry.status === 'asks' || entry.status === 'ask-rule').length);
    assert.match(answer.summary, new RegExp(`^${answer.asks} commands will ask for permission in default mode`));
    assert.deepEqual(answer.findings, [], 'a missing user or managed file is silent');
    assertNoBlanket(answer);
  } finally { await box.cleanup(); }
});

test('wildcard forms: a trailing ` *` and the legacy `:*` cover the bare command and its arguments, another prefix does not', async () => {
  for (const rule of ['Bash(pnpm test *)', 'Bash(pnpm test:*)']) {
    const box = await sandbox();
    try {
      await box.settings('local', { permissions: { allow: [rule] } });
      const answer = box.check();
      assert.equal(row(answer, 'pnpm test').status, 'covered', rule);
      assert.equal(row(answer, 'pnpm test src/a.test.ts').status, 'covered', rule);
      assert.ok(!answer.rules.some((entry) => entry.startsWith('Bash(pnpm test')), rule);
    } finally { await box.cleanup(); }
  }
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(pnpm run *)'] } });
    const answer = box.check();
    assert.equal(row(answer, 'pnpm test').status, 'asks');
    assert.equal(row(answer, 'pnpm test src/a.test.ts').status, 'asks');
  } finally { await box.cleanup(); }
});

test('a fixture settings file: the runner rule covers both runner steps', async () => {
  const box = await sandbox();
  try {
    await copyFile(path.join(FIXTURES, 'runner-allowed.json'), path.join(box.work, '.claude/settings.local.json'));
    const answer = box.check();
    assert.equal(row(answer, 'pnpm test').status, 'covered');
    assert.equal(row(answer, 'pnpm test src/a.test.ts').status, 'covered');
  } finally { await box.cleanup(); }
});

test('a user-scope deny beats a local allow: reported denied, never listed in rules', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(make build)'] } });
    await box.settings('user', { permissions: { deny: ['Bash(make build)'] } });
    const answer = box.check();
    assert.equal(row(answer, 'make build').status, 'denied');
    assert.ok(!answer.rules.includes('Bash(make build)'));
    assert.match(answer.summary, /denied by a deny rule will fail/);
  } finally { await box.cleanup(); }
});

test('a project ask beats an allow: reported ask-rule, never listed in rules', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(pnpm test *)'] } });
    await box.settings('project', { permissions: { ask: ['Bash(pnpm test *)'] } });
    const answer = box.check();
    assert.equal(row(answer, 'pnpm test').status, 'ask-rule');
    assert.ok(!answer.rules.some((entry) => entry.startsWith('Bash(pnpm test')));
  } finally { await box.cleanup(); }
});

test('a compound command with only its first half allowed asks for the second half alone', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(make lint)'] } });
    const answer = box.check();
    assert.equal(row(answer, 'make lint').status, 'covered');
    assert.equal(row(answer, 'make build').status, 'asks');
    assert.equal(row(answer, 'make build').whole, 'make lint && make build');
    assert.ok(answer.rules.includes('Bash(make build)'));
    assert.ok(!answer.rules.includes('Bash(make lint)'));
    assert.ok(!answer.rules.includes('Bash(make lint && make build)'));
  } finally { await box.cleanup(); }
});

test('a redirection\'s & is never a separator: `2>&1 | tail` yields the two real commands', async () => {
  const box = await sandbox();
  try {
    await writeFile(path.join(box.work, PLAN), '# Plan\n\n## Phases\n\n### Phase 1 — Redirect\n- **Verification:**\n  - `(auto)` `pnpm test 2>&1 | tail -5` — the suite passes.\n\n## Execution log\n');
    const answer = box.check();
    assert.ok(answer.rules.includes('Bash(pnpm test 2>&1)'));
    assert.ok(answer.rules.includes('Bash(tail -5)'));
    assert.ok(!answer.rules.includes('Bash(pnpm test 2>)'));
    assert.ok(!answer.rules.includes('Bash(1)'));
  } finally { await box.cleanup(); }
});

test('a malformed local file is a finding and the reading still answers', async () => {
  const box = await sandbox();
  try {
    await copyFile(path.join(FIXTURES, 'malformed.json'), path.join(box.work, '.claude/settings.local.json'));
    const answer = box.check();
    assert.equal(answer.findings.length, 1);
    assert.match(answer.findings[0], /^could not read .*settings\.local\.json: /);
    assert.equal(answer.verdict, 'asks');
    assert.ok(answer.rules.length > 0);
  } finally { await box.cleanup(); }
});

test('defaultMode auto is ignored from a local file and honored from user settings', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { defaultMode: 'auto' } });
    let answer = box.check();
    assert.deepEqual(answer.mode, { value: 'default', source: 'assumed' });
    assert.equal(answer.verdict, 'asks');
    await box.settings('user', { permissions: { defaultMode: 'auto' } });
    answer = box.check();
    assert.deepEqual(answer.mode, { value: 'auto', source: 'settings' });
    assert.equal(answer.verdict, 'wont-stall');
    assert.match(answer.summary, /^auto mode: nothing will stall/);
  } finally { await box.cleanup(); }
});

test('dontAsk gives denies, bypassPermissions never-asks, and denyInsteadOfPrompting reads like dontAsk', async () => {
  const box = await sandbox();
  try {
    await box.settings('user', { permissions: { defaultMode: 'dontAsk' } });
    let answer = box.check();
    assert.equal(answer.verdict, 'denies');
    assert.match(answer.summary, /will fail and park/);
    await box.settings('user', { permissions: { defaultMode: 'bypassPermissions' } });
    answer = box.check();
    assert.equal(answer.verdict, 'never-asks');
    await box.settings('user', { permissions: { denyInsteadOfPrompting: true } });
    answer = box.check();
    assert.equal(answer.mode.value, 'dontAsk');
    assert.equal(answer.verdict, 'denies');
  } finally { await box.cleanup(); }
});

test('a fresh hook record of the session mode overrides settings, a 10-minute-old one does not', async () => {
  const box = await sandbox();
  try {
    await box.settings('user', { permissions: { defaultMode: 'default' } });
    const record = path.join(box.work, '.git/esq/permission-mode.json');
    await mkdir(path.dirname(record), { recursive: true });
    await writeFile(record, JSON.stringify({ mode: 'auto', at: new Date().toISOString() }));
    let answer = box.check();
    assert.deepEqual(answer.mode, { value: 'auto', source: 'hook' });
    assert.equal(answer.verdict, 'wont-stall');
    await writeFile(record, JSON.stringify({ mode: 'auto', at: new Date(Date.now() - 10 * 60_000).toISOString() }));
    answer = box.check();
    assert.deepEqual(answer.mode, { value: 'default', source: 'settings' });
    assert.equal(answer.verdict, 'asks');
    await writeFile(record, JSON.stringify({ mode: 'yolo', at: new Date().toISOString() }));
    assert.equal(box.check().mode.source, 'settings', 'a mode outside the closed set is no record');
  } finally { await box.cleanup(); }
});

test('acceptEdits covers the Edit tool; a full allow set reads nothing-asks', async () => {
  const box = await sandbox();
  try {
    await box.settings('user', { permissions: { defaultMode: 'acceptEdits' } });
    let answer = box.check();
    assert.equal(row(answer, 'Edit').status, 'covered');
    assert.ok(!answer.rules.includes('Edit(/**)'));
    await box.settings('user', { permissions: { defaultMode: 'acceptEdits', allow: [...answer.rules] } });
    answer = box.check();
    // The one step with two code spans is unpredictable, not uncovered.
    assert.equal(answer.verdict, 'nothing-asks');
    assert.deepEqual(answer.rules, []);
  } finally { await box.cleanup(); }
});

test('no rule handed out is ever a blanket grant, whatever the plan spells', async () => {
  const box = await sandbox();
  try {
    await writeFile(path.join(box.work, 'docs/plans/blanket.md'), '# Blanket\n\n### Phase 1 — x\n- **Verification:**\n  - `(auto)` `git *` — a blanket.\n  - `(auto)` `*` — another.\n\n## Execution log\n');
    const answer = box.check([PLAN, 'docs/plans/blanket.md']);
    assertNoBlanket(answer);
    assert.ok(!answer.rules.includes('Bash(*)'));
  } finally { await box.cleanup(); }
});

test('a step with two code spans is unpredictable, named by plan and phase, never guessed', async () => {
  const box = await sandbox();
  try {
    const answer = box.check();
    assert.equal(answer.unpredictable.length, 1);
    assert.equal(answer.unpredictable[0].plan, PLAN);
    assert.equal(answer.unpredictable[0].phase, 1);
    assert.ok(!answer.commands.some((entry) => /cmd-one|cmd-two/.test(entry.command)));
    assert.match(answer.summary, /1 \(auto\) step could not be read/);
  } finally { await box.cleanup(); }
});

test('the reading writes nothing anywhere', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(make lint)'] } });
    await box.settings('user', { permissions: { deny: ['Bash(make build)'] } });
    const before = await snapshot(box.root);
    box.check();
    assert.deepEqual(await snapshot(box.root), before);
  } finally { await box.cleanup(); }
});

test('a plan path that does not exist is refused with exit 2', async () => {
  const box = await sandbox();
  try {
    const result = spawnSync(process.execPath, [BIN, 'permissions', 'check', 'docs/plans/missing.md'], { cwd: box.work, encoding: 'utf8', env: box.env });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /plan not found: docs\/plans\/missing\.md/);
  } finally { await box.cleanup(); }
});

// ── esq permissions allow ─────────────────────────────────────────────────────

const LOCAL = '.claude/settings.local.json';
const EXCLUDE = '.git/info/exclude';
const excludeLines = async (box) => (await readFile(path.join(box.work, EXCLUDE), 'utf8').catch(() => '')).split('\n').filter((line) => line === '/.claude/settings.local.json');

test('allow keeps every existing entry and key, and gains exactly the reading\'s rules', async () => {
  const box = await sandbox();
  try {
    const before = { model: 'opus', permissions: { allow: ['Bash(make lint)'], deny: ['Bash(rm -rf *)'], ask: ['Bash(git push *)'], defaultMode: 'default' }, env: { FOO: '1' } };
    await box.settings('local', before);
    const reading = box.check();
    const answer = box.allow();
    assert.deepEqual(answer.added, reading.rules);
    assert.ok(answer.added.length > 0);
    assert.equal(answer.kept, 1);
    assert.equal(answer.file, path.join(await import('node:fs').then((fs) => fs.realpathSync(box.work)), LOCAL));
    assert.deepEqual(answer.findings, []);
    const after = JSON.parse(await readFile(path.join(box.work, LOCAL), 'utf8'));
    assert.deepEqual(after, { ...before, permissions: { ...before.permissions, allow: ['Bash(make lint)', ...reading.rules] } });
    assertNoBlanket({ rules: answer.added });
    assert.equal(box.check().verdict, 'nothing-asks', 'the walk now runs alone, the unreadable step aside');
  } finally { await box.cleanup(); }
});

test('a second allow adds nothing and writes nothing', async () => {
  const box = await sandbox();
  try {
    box.allow();
    const before = await snapshot(box.root);
    const answer = box.allow();
    assert.deepEqual(answer.added, []);
    assert.equal(answer.excluded, false);
    assert.deepEqual(await snapshot(box.root), before);
  } finally { await box.cleanup(); }
});

test('allow creates an absent .claude directory and file, and excludes it from git once', async () => {
  const box = await sandbox();
  try {
    await rm(path.join(box.work, '.claude'), { recursive: true });
    const answer = box.allow();
    assert.ok(answer.added.length > 0);
    assert.equal(answer.excluded, true);
    const written = JSON.parse(await readFile(path.join(box.work, LOCAL), 'utf8'));
    assert.deepEqual(written, { permissions: { allow: answer.added } });
    assert.equal((await excludeLines(box)).length, 1);
    const status = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: box.work, encoding: 'utf8' });
    assert.ok(!status.includes('settings.local.json'), 'the local file leaves the tree clean');
    await box.settings('local', { permissions: { allow: [] } });
    assert.equal(box.allow().excluded, false);
    assert.equal((await excludeLines(box)).length, 1, 'the exclude line is written once');
  } finally { await box.cleanup(); }
});

test('an already ignored local file gets no exclude line', async () => {
  const box = await sandbox();
  try {
    await writeFile(path.join(box.work, '.gitignore'), '.claude/settings.local.json\n');
    const answer = box.allow();
    assert.ok(answer.added.length > 0);
    assert.equal(answer.excluded, false);
    assert.equal((await excludeLines(box)).length, 0);
  } finally { await box.cleanup(); }
});

test('a malformed local file is refused, byte-identical', async () => {
  const box = await sandbox();
  try {
    await copyFile(path.join(FIXTURES, 'malformed.json'), path.join(box.work, LOCAL));
    const before = await snapshot(box.root);
    const answer = box.allow();
    assert.deepEqual(answer.added, []);
    assert.equal(answer.findings.length, 1);
    assert.match(answer.findings[0], /settings\.local\.json/);
    assert.deepEqual(await snapshot(box.root), before);
  } finally { await box.cleanup(); }
});

test('a git-tracked local file is refused, byte-identical', async () => {
  const box = await sandbox();
  try {
    await box.settings('local', { permissions: { allow: ['Bash(make lint)'] } });
    execFileSync('git', ['add', '--', LOCAL], { cwd: box.work });
    const before = await snapshot(box.root);
    const answer = box.allow();
    assert.deepEqual(answer.added, []);
    assert.equal(answer.findings.length, 1);
    assert.match(answer.findings[0], /tracked by git/);
    assert.deepEqual(await snapshot(box.root), before);
  } finally { await box.cleanup(); }
});

test('allow never adds a rule a deny or an ask rule matches', async () => {
  const box = await sandbox();
  try {
    await box.settings('user', { permissions: { deny: ['Bash(make build)'], ask: ['Bash(git commit *)'] } });
    const answer = box.allow();
    assert.ok(answer.added.length > 0);
    assert.ok(!answer.added.includes('Bash(make build)'));
    assert.ok(!answer.added.includes('Bash(git commit *)'));
    const written = JSON.parse(await readFile(path.join(box.work, LOCAL), 'utf8'));
    assert.ok(!written.permissions.allow.includes('Bash(make build)'));
  } finally { await box.cleanup(); }
});
