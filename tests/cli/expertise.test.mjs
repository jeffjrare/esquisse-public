import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { detectStack, expertiseMatch, expertiseOutline, expertiseOutlines, expertiseRead, expertiseSpanMatches, stackSpanMatches } from '../../plugin/lib/cli.mjs';

// `esq expertise match`: pure string matching of paths against each expertise module's `**Paths:**`,
// stack detection against its `**Stack:**`, over fixture modules and the shipped catalog.
const bin = fileURLToPath(new URL('../../plugin/bin/esq', import.meta.url));
const dir = fileURLToPath(new URL('./fixtures/expertise/', import.meta.url));
const match = (paths, options = {}) => expertiseMatch(paths, { dir, today: '2026-10-23', ...options });
const ids = (answer) => answer.skills.map((skill) => skill.id);
const readDir = fileURLToPath(new URL('./fixtures/expertise-read/', import.meta.url));
const read = (name, chosen = []) => expertiseRead(name, chosen, { dir: readDir, today: '2026-10-23' });

test('an Android path matches the Android skill only, with its age', async () => {
  const answer = await match(['shell/android/app/build.gradle']);
  assert.deepEqual(answer.skills, [{ id: 'esq:good', file: path.join(dir, 'good.md'), asOf: '2026-10-01', ageDays: 22, stale: false, matched: ['shell/android/app/build.gradle'] }]);
});

test('an iOS path that does not exist yet still matches, and a stale As of is flagged', async () => {
  const answer = await match(['shell/ios/App/App/Info.plist']);
  assert.deepEqual(ids(answer), ['esq:stale']);
  assert.equal(answer.skills[0].ageDays, 295);
  assert.equal(answer.skills[0].stale, true);
});

test('mixed paths match each skill on its own path, and an unrelated or vendored path matches nothing', async () => {
  const answer = await match(['shell/android/build.gradle', 'shell/ios/App/Podfile', 'frontend/src/App.tsx', 'node_modules/@capacitor/android/build.gradle']);
  assert.deepEqual(answer.skills.map(({ id, matched }) => ({ id, matched })), [
    { id: 'esq:good', matched: ['shell/android/build.gradle'] },
    { id: 'esq:stale', matched: ['shell/ios/App/Podfile'] },
  ]);
  assert.deepEqual(ids(await match(['frontend/src/App.tsx'])), []);
  assert.deepEqual(ids(await match(['node_modules/@capacitor/android/capacitor/build.gradle'])), []);
});

test('a module with no Paths line or a malformed Stack span lands in unread without failing the call', async () => {
  const answer = await match(['android/app/build.gradle']);
  assert.deepEqual(answer.unread, [
    { id: 'esq:badstack', reason: '**Stack:** span `Not A Package` is neither a package name nor @scope/*' },
    { id: 'esq:nopaths', reason: 'no **Paths:** line naming a backticked span' },
  ]);
});

test('a named id comes back named whether a path matched it or not, and an unknown id lands in unread', async () => {
  const answer = await match(['frontend/src/App.tsx'], { named: ['esq:stale', 'esq:nope'] });
  assert.deepEqual(answer.skills.map(({ id, matched, named }) => ({ id, matched, named })), [{ id: 'esq:stale', matched: [], named: true }]);
  assert.deepEqual(answer.unread.at(-1), { id: 'esq:nope', reason: 'no expertise module by that id' });
});

test('stack detection reads the root and tracked manifests, never node_modules, and counts what it skips', async () => {
  const env = { ...process.env, NODE_ENV: '', ESQ_TEST_GIT_ROOT: '', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-stack-'));
  const git = (...args) => spawnSync('git', ['-C', root, ...args], { env, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ dependencies: { stripe: '1', '@stripe/stripe-js': '1' } }));
  await mkdir(path.join(root, 'backend'), { recursive: true });
  await writeFile(path.join(root, 'backend/package.json'), JSON.stringify({ devDependencies: { '@prisma/client': '1' } }));
  await mkdir(path.join(root, 'node_modules/stripe'), { recursive: true });
  await writeFile(path.join(root, 'node_modules/stripe/package.json'), JSON.stringify({ dependencies: { 'vendored-only': '1' } }));
  await mkdir(path.join(root, 'big'), { recursive: true });
  await writeFile(path.join(root, 'big/package.json'), JSON.stringify({ dependencies: { huge: '1' }, filler: 'x'.repeat(600 * 1024) }));
  await mkdir(path.join(root, 'bad'), { recursive: true });
  await writeFile(path.join(root, 'bad/package.json'), '{ not json');
  git('add', 'backend/package.json', 'big/package.json', 'bad/package.json');
  git('add', '-f', 'node_modules/stripe/package.json');
  // The root manifest is detected though untracked, from a subdirectory too.
  const stack = await detectStack(path.join(root, 'backend'));
  assert.deepEqual(stack, { packages: ['@prisma/client', '@stripe/stripe-js', 'stripe'], detection: { manifests: 2, skipped: 2 } });
  const answer = await match(['frontend/src/App.tsx'], { all: true, stack });
  assert.deepEqual(answer.detection, { manifests: 2, skipped: 2 });
  assert.deepEqual(answer.skills.map(({ id, matched, stack: found }) => ({ id, matched, stack: found })), [
    { id: 'esq:good', matched: [], stack: ['@stripe/stripe-js', 'stripe'] },
    { id: 'esq:prisma', matched: [], stack: ['@prisma/client'] },
    { id: 'esq:stale', matched: [], stack: [] },
  ]);
  // Outside a repository, the directory's own manifest is the whole stack.
  const plain = await mkdtemp(path.join(os.tmpdir(), 'esq-stack-plain-'));
  await writeFile(path.join(plain, 'package.json'), JSON.stringify({ peerDependencies: { react: '1' }, optionalDependencies: { bullmq: '1' } }));
  assert.deepEqual(await detectStack(plain), { packages: ['bullmq', 'react'], detection: { manifests: 1, skipped: 0 } });
  assert.equal(stackSpanMatches('@radix-ui/*', '@radix-ui/react-dialog'), true);
  assert.equal(stackSpanMatches('@radix-ui/*', '@radix-ui-x/react'), false);
  assert.equal(stackSpanMatches('stripe', 'stripe-node'), false);
});

test('segment matching: a directory span matches anywhere, a file span ends with the path, * stays in a segment', () => {
  assert.equal(expertiseSpanMatches('ios/', 'ios/'), true);
  assert.equal(expertiseSpanMatches('ios/', 'apps/mobile/ios/App/AppDelegate.swift'), true);
  assert.equal(expertiseSpanMatches('ios/', 'src/iosfoo/x.ts'), false);
  assert.equal(expertiseSpanMatches('*.xcodeproj/', 'ios/App/App.xcodeproj/project.pbxproj'), true);
  assert.equal(expertiseSpanMatches('Info.plist', 'Info.plist/other'), false);
  assert.equal(expertiseSpanMatches('capacitor.config.*', 'shell/capacitor.config.ts'), true);
  assert.equal(expertiseSpanMatches('*.gradle', 'a/b.gradle.kts'), false);
});

test('the CLI answers the shipped modules with their files, --all every module, and the preflight its named ids', async () => {
  const cli = spawnSync(process.execPath, [bin, 'expertise', 'match', 'shell/android/app/build.gradle', 'shell/ios/App/App/Info.plist', 'frontend/src/App.tsx'], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
  const shipped = JSON.parse(cli.stdout);
  const android = shipped.skills.find((skill) => skill.id === 'esq:capacitor-android');
  assert.deepEqual(android.matched, ['shell/android/app/build.gradle']);
  assert.ok(existsSync(android.file) && android.file.endsWith(path.join('plugin', 'expertise', 'capacitor-android.md')));
  assert.deepEqual(shipped.skills.find((skill) => skill.id === 'esq:capacitor-ios').matched, ['shell/ios/App/App/Info.plist']);
  assert.ok(shipped.skills.every((skill) => !skill.matched.includes('frontend/src/App.tsx')));
  assert.deepEqual(shipped.unread, []);
  assert.match(spawnSync(process.execPath, [bin, 'expertise', 'match'], { encoding: 'utf8' }).stderr, /usage: esq expertise match/);
  const piped = JSON.parse(spawnSync(process.execPath, [bin, 'expertise', 'match', '--paths', '-'], { input: 'android/app/build.gradle\n', encoding: 'utf8' }).stdout);
  assert.ok(piped.skills.some((skill) => skill.id === 'esq:capacitor-android'));
  const all = JSON.parse(spawnSync(process.execPath, [bin, 'expertise', 'match', '--all'], { encoding: 'utf8' }).stdout);
  assert.ok(all.skills.length >= 8);
  assert.ok(all.skills.every((skill) => existsSync(skill.file) && Array.isArray(skill.matched) && Array.isArray(skill.stack)));
  assert.deepEqual(Object.keys(all.detection).sort(), ['manifests', 'skipped']);

  const env = { ...process.env, NODE_ENV: '', ESQ_TEST_GIT_ROOT: '', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
  const root = await mkdtemp(path.join(os.tmpdir(), 'esq-expertise-'));
  const git = (...args) => spawnSync('git', ['-C', root, ...args], { env, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'Test');
  await mkdir(path.join(root, 'docs/plans'), { recursive: true });
  const plan = (touched, expertise = '') => `# A plan\n\n**Branch:** main\n\n**Origin:** main\n\n## Phases\n\n### Phase 1 — one\n- **Files touched:** ${touched}\n${expertise}- task\n\n## Execution log\n<!-- Appended by /esq:build -->\n`;
  const preflight = async (touched, expertise) => {
    await writeFile(path.join(root, 'docs/plans/app.md'), plan(touched, expertise));
    git('add', '-A');
    git('commit', '-q', '-m', 'plan');
    const run = spawnSync(process.execPath, [bin, 'next-phase', 'docs/plans/app.md', '--preflight'], { cwd: root, env, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout).expertise;
  };
  const ios = await preflight('`ios/`');
  // `ios/` is the iOS target's and the store-release ledger's: both modules list it.
  assert.deepEqual(ios.skills.map((skill) => skill.id), ['esq:capacitor-ios', 'esq:store-releases']);
  // The preflight entry is the section outline, never a file to read whole nor the matched paths.
  assert.deepEqual(Object.keys(ios.skills[0]).sort(), ['ageDays', 'id', 'sections', 'stale']);
  assert.deepEqual(ios.skills[0].sections[0], { ...ios.skills[0].sections[0], id: 0, heading: null });
  assert.ok(ios.skills[0].sections.slice(1).every((section) => section.level >= 2 && typeof section.heading === 'string' && section.bytes > 0));
  assert.deepEqual((await preflight('`frontend/src/App.tsx`')).skills, []);
  const named = await preflight('`frontend/src/App.tsx`', '- **Expertise:** `esq:store-review`, `esq:nope`. Read for pointers.\n');
  assert.deepEqual(named.skills.map(({ id, named: flag, sections }) => ({ id, named: flag, outlined: sections.length > 1 })), [{ id: 'esq:store-review', named: true, outlined: true }]);
  assert.deepEqual(named.unread, [{ id: 'esq:nope', reason: 'no expertise module by that id' }]);
});

// `esq expertise read`: one module's chosen sections, numbered as the preflight's outline numbers them.
test('expertise read answers the chosen sections: id 0 is the preamble, a parent carries its child once, fences hide headings', async () => {
  const outline = expertiseOutline(await readFile(path.join(readDir, 'sections.md'), 'utf8'));
  assert.deepEqual(outline.map(({ id, level, heading }) => ({ id, level, heading })), [
    { id: 0, level: 1, heading: null },
    { id: 1, level: 2, heading: 'First' },
    { id: 2, level: 3, heading: 'First child' },
    { id: 3, level: 2, heading: 'Second' },
  ]);
  assert.ok(outline.every((section) => section.bytes > 0));

  const preamble = await read('esq:sections', ['0']);
  assert.deepEqual({ ...preamble, sections: undefined }, { id: 'esq:sections', asOf: '2026-10-01', ageDays: 22, stale: false, sections: undefined });
  assert.equal(preamble.sections.length, 1);
  assert.match(preamble.sections[0].text, /^---\nname: sections/);
  assert.match(preamble.sections[0].text, /# Sections\n[\s\S]*A preamble line\.\n\n$/);
  assert.doesNotMatch(preamble.sections[0].text, /## First/);

  const second = await read('sections', ['3']);
  assert.deepEqual(second.sections.map(({ id, heading }) => ({ id, heading })), [{ id: 3, heading: 'Second' }]);
  assert.doesNotMatch(second.sections[0].text, /First/);

  const parent = await read('sections', ['2', '1']);
  assert.deepEqual(parent.sections.map((section) => section.id), [1]);
  assert.equal(parent.sections[0].text.match(/Child body/g).length, 1);
  assert.match(parent.sections[0].text, /# not a heading/);
  assert.doesNotMatch(parent.sections[0].text, /Second body/);

  const whole = await read('sections');
  assert.deepEqual(whole.sections.map(({ id, heading, from }) => ({ id, heading, from })), [{ id: null, heading: null, from: 1 }]);
  assert.equal(whole.sections[0].text, await readFile(path.join(readDir, 'sections.md'), 'utf8'));

  assert.deepEqual(await read('sections', ['4']), { refuse: true, reason: 'unknown section id(s) 4 — esq:sections has ids 0–3', id: 'esq:sections', asOf: '2026-10-01', ageDays: 22, stale: false });
  assert.equal((await read('sections', ['x'])).refuse, true);
  assert.equal((await read('esq:nope', ['0'])).refuse, true);
  assert.match((await read('nope')).reason, /^no expertise module nope/);

  const cli = spawnSync(process.execPath, [bin, 'expertise', 'read', 'esq:testing-pitfalls', '0'], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout).sections.map((section) => section.id), [0]);
  const refused = spawnSync(process.execPath, [bin, 'expertise', 'read', 'esq:nope'], { encoding: 'utf8' });
  assert.equal(refused.status, 1);
  assert.equal(JSON.parse(refused.stdout).refuse, true);
  assert.match(spawnSync(process.execPath, [bin, 'expertise', 'read'], { encoding: 'utf8' }).stderr, /esq expertise read <esq:name\|name>/);
});

// `--describe`: what each module covers, so a command that designs work chooses by subject.
test('match --all --describe answers every shipped description under 24 KB; unflagged, the answer carries none', async () => {
  const run = (...args) => spawnSync(process.execPath, [bin, 'expertise', 'match', ...args], { encoding: 'utf8' });
  const described = run('--all', '--describe');
  assert.equal(described.status, 0, described.stderr);
  assert.ok(Buffer.byteLength(described.stdout) < 24 * 1024, `${Buffer.byteLength(described.stdout)} bytes`);
  const answer = JSON.parse(described.stdout);
  assert.deepEqual(answer.unread, []);
  assert.ok(answer.skills.length >= 8);
  assert.ok(answer.skills.every((skill) => typeof skill.description === 'string' && skill.description.length > 0), 'every shipped module carries its description');
  const plain = JSON.parse(run('--all').stdout);
  assert.ok(plain.skills.every((skill) => !('description' in skill)));
  assert.deepEqual(answer.skills.map(({ description, ...rest }) => rest), plain.skills);
  const fixture = await match([], { all: true, describe: true, stack: { packages: [], detection: { manifests: 0, skipped: 0 } } });
  assert.equal(fixture.skills.find((skill) => skill.id === 'esq:good').description.length > 0, true);
  // `--describe` belongs to `--all`: alone it is refused, never silently ignored.
  assert.match(run('--describe', 'a.ts').stderr, /usage: esq expertise match/);
});

// `esq expertise outline`: the outline of the modules a conception command chose, never a body.
test('expertise outline answers each chosen module once, in order, with its sections; an unknown id is unread', async () => {
  const answer = await expertiseOutlines(['sections', 'esq:nope', 'esq:sections'], { dir: readDir, today: '2026-10-23' });
  assert.deepEqual(answer.skills.map(({ id, ageDays, stale }) => ({ id, ageDays, stale })), [{ id: 'esq:sections', ageDays: 22, stale: false }]);
  assert.deepEqual(Object.keys(answer.skills[0]).sort(), ['ageDays', 'id', 'sections', 'stale']);
  assert.deepEqual(answer.skills[0].sections, expertiseOutline(await readFile(path.join(readDir, 'sections.md'), 'utf8')));
  assert.deepEqual(answer.unread, [{ id: 'esq:nope', reason: 'no expertise module by that id' }]);
  const cli = spawnSync(process.execPath, [bin, 'expertise', 'outline', 'esq:store-review', 'esq:capacitor-ios'], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  const shipped = JSON.parse(cli.stdout);
  assert.deepEqual(shipped.skills.map((skill) => skill.id), ['esq:store-review', 'esq:capacitor-ios']);
  assert.ok(shipped.skills.every((skill) => skill.sections[0].id === 0 && skill.sections.length > 1));
  assert.ok(!cli.stdout.includes('**Paths:**'), 'never a body');
  assert.match(spawnSync(process.execPath, [bin, 'expertise', 'outline'], { encoding: 'utf8' }).stderr, /esq expertise outline <esq:name\|name>/);
});

// `esq:llm-features` knows `ai-` names, not only `-ai` ones; the negatives keep the widened pattern honest.
test('the shipped llm-features module matches ai-* names and leaves air, email and main alone', async () => {
  const llm = async (file) => (await expertiseMatch([file])).skills.some((skill) => skill.id === 'esq:llm-features');
  for (const file of ['src/import/ai-extract.ts', 'src/import/smart-ai-extract.ts', 'src/ai_summary.py', 'src/summary_ai.py']) assert.equal(await llm(file), true, file);
  for (const file of ['src/air-quality.ts', 'src/email.ts', 'src/main.ts']) assert.equal(await llm(file), false, file);
});
