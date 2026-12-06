import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../../plugin/lib/cli.mjs';
import { legacyState, notesCheck, parseLedger, releaseBump, releaseImport, releaseInit, releaseRecord, releaseStatus, renderLedger } from '../../plugin/lib/releases.mjs';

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

// ── Task 1.2: init and import ────────────────────────────────────────────────────────────────

test('init writes the header and each live baseline, and refuses a second init or a non-store locale', async () => {
  const { root, c } = await repo();
  const result = await releaseInit(root, JSON.stringify({ ...CONFIG, live: { play: { version: '1.2.14', commit: c.E, build: 28677986, date: '2026-11-29' } } }));
  assert.equal(result.initialized, true);
  const text = await ledgerText(root);
  assert.match(text, /\*\*Locales:\*\* play: fr-CA \(default\), en-CA, en-US · app-store: fr-CA \(primary\), en-US/);
  assert.match(text, new RegExp(`\\| 1\\.2\\.14 \\| 28677986 \\| ${short(c.E)} \\| live \\| live 2026-11-29 \\|`));
  assert.match((await releaseInit(root, JSON.stringify(CONFIG))).reason, /already exists/);
  const { root: other } = await repo();
  const refused = await releaseInit(other, JSON.stringify({ ...CONFIG, locales: { play: ['fr'] } }));
  assert.match(refused.reason, /Google Play spells it fr-CA or fr-FR/);
  assert.match((await releaseInit(other, JSON.stringify({ ...CONFIG, stores: ['play', 'amazon'] }))).reason, /unknown store `amazon`/);
  await assert.rejects(readFile(path.join(other, LEDGER)), { code: 'ENOENT' });
});

test('the legacy lexicon maps leading words and refuses what it cannot place', () => {
  assert.equal(legacyState('built — held'), 'built');
  assert.equal(legacyState('live 2026-11-29'), 'live');
  assert.equal(legacyState('live (superseded)'), 'superseded');
  assert.equal(legacyState('live 2026-11-21 (superseded)'), 'superseded');
  assert.equal(legacyState('internal (TestFlight), held'), 'internal');
  assert.equal(legacyState('internal, skipped'), 'skipped');
  assert.equal(legacyState('in review — rejected 5.6 2026-12-01, resubmitted same day'), 'in-review');
  assert.equal(legacyState('skipped (crashed at launch, internal only)'), 'skipped');
  assert.equal(legacyState('waiting on the owner'), null);
});

test('import reads the legacy tables into the ledger, and an unmappable state is refused byte-identically', async () => {
  const { root, c } = await imported();
  const { ledger, errors } = parseLedger(await ledgerText(root));
  assert.deepEqual(errors, []);
  const play = Object.fromEntries(ledger.versions.play.map((entry) => [entry.version, entry]));
  assert.equal(play['1.2.14'].state, 'live');
  assert.equal(play['1.2.14'].commit, short(c.E));
  assert.deepEqual(play['1.2.14'].history, [{ state: 'built', date: '2026-11-28' }, { state: 'live', date: '2026-11-29' }]);
  assert.equal(play['1.2.13'].state, 'superseded');
  assert.equal(play['1.2.6'].commit, '');
  const apple = Object.fromEntries(ledger.versions['app-store'].map((entry) => [entry.version, entry]));
  assert.equal(apple['1.2.13'].state, 'in-review');
  assert.equal(apple['1.2.13'].history.at(-1).date, '2026-12-01');
  assert.equal(apple['1.2.14'].state, 'skipped');
  assert.equal(apple['1.2.7'].state, 'superseded');
  assert.equal(ledger.owed.length, 3);
  assert.deepEqual(ledger.owed[0].stores, ['play', 'app-store']);
  assert.equal(ledger.owed[0].step, '4');
  assert.equal(ledger.owed[0].resume, '/esq:land docs/plans/2026-11-28-menu-full-screen.md --from 5');
  assert.equal(ledger.owed[2].plan, '');

  const { root: fresh, c: commits } = await repo();
  await releaseInit(fresh, JSON.stringify(CONFIG));
  const before = await ledgerText(fresh);
  const legacy = (await readFile(LEGACY, 'utf8')).replace(/\{\{([A-J])\}\}/g, (_, key) => commits[key].slice(0, 8)).replace('| internal, skipped |', '| parked for later |');
  await writeFile(path.join(fresh, 'legacy.md'), legacy);
  const refused = await releaseImport(fresh, 'legacy.md');
  assert.equal(refused.refuse, true);
  assert.match(refused.reason, /line \d+: State `parked for later` maps to none of/);
  assert.equal(await ledgerText(fresh), before);
  assert.match((await releaseImport(root, 'legacy.md')).reason, /already holds rows/);
});

// ── Task 1.3: record ─────────────────────────────────────────────────────────────────────────

test('record refuses a submission over a pending review, and a version at another commit on another store', async () => {
  const { root, c } = await imported();
  const before = await ledgerText(root);
  const stacked = await releaseRecord(root, { store: 'app-store', version: '1.2.15', state: 'submitted' });
  assert.equal(stacked.refuse, true);
  assert.match(stacked.reason, /App Store 1\.2\.13 is in-review since 2026-12-01 — a store takes one review at a time/);
  const split = await releaseRecord(root, { store: 'play', version: '1.2.15', state: 'built', commit: c.I });
  assert.match(split.reason, /App Store 1\.2\.15 is at [0-9a-f]{12}, not [0-9a-f]{12} — one version is one commit across stores/);
  assert.equal((await releaseRecord(root, { store: 'play', version: '1.2.16', state: 'built', commit: c.I })).recorded, true);
  assert.match((await releaseRecord(root, { store: 'app-store', version: '1.2.16', state: 'built', commit: c.J })).reason, /Google Play 1\.2\.16 is at/);
  assert.notEqual(await ledgerText(root), before);
});

test('record refuses a version not above the highest, an illegal transition and an unresolvable commit, byte-identically', async () => {
  const { root } = await imported();
  const before = await ledgerText(root);
  assert.equal((await releaseRecord(root, { store: 'play', version: '1.2.15', state: 'internal' })).recorded, true);
  const after = await ledgerText(root);
  assert.match((await releaseRecord(root, { store: 'play', version: '1.2.14.1', state: 'built' })).reason, /1\.2\.14\.1 is not greater than Google Play's highest, 1\.2\.15/);
  assert.match((await releaseRecord(root, { store: 'play', version: '1.2.15', state: 'live' })).reason, /internal → live is not a legal transition \(legal: submitted, skipped\)/);
  assert.match((await releaseRecord(root, { store: 'play', version: '1.3.0', state: 'submitted' })).reason, /a new version enters as built or internal/);
  assert.match((await releaseRecord(root, { store: 'play', version: '1.3.0', state: 'built', commit: 'deadbeefdead' })).reason, /does not resolve to a commit/);
  assert.match((await releaseRecord(root, { store: 'play', version: '1.2.15', state: 'internal', build: '1' })).reason, /a filled cell is never changed/);
  assert.equal(await ledgerText(root), after);
  assert.notEqual(before, after);
});

test('live supersedes the previous live, and an older version still moves after a newer one is built', async () => {
  const { root } = await imported();
  const result = await releaseRecord(root, { store: 'app-store', version: '1.2.13', state: 'live', date: '2026-12-04' });
  assert.equal(result.recorded, true);
  assert.equal(result.superseded, '1.2.10');
  const { ledger } = parseLedger(await ledgerText(root));
  const apple = Object.fromEntries(ledger.versions['app-store'].map((entry) => [entry.version, entry]));
  assert.equal(apple['1.2.13'].state, 'live');
  assert.equal(apple['1.2.10'].state, 'superseded');
  assert.deepEqual(apple['1.2.10'].history.at(-1), { state: 'superseded', date: '2026-12-04' });
  // Repeating the current state fills a blank cell only.
  const { root: other, c } = await repo();
  await releaseInit(other, JSON.stringify(CONFIG));
  assert.equal((await releaseRecord(other, { store: 'play', version: '2.0.0', state: 'built', commit: c.H })).created, true);
  assert.deepEqual((await releaseRecord(other, { store: 'play', version: '2.0.0', state: 'built', build: '42' })).filled, ['build']);
  assert.equal((await releaseRecord(other, { store: 'play', version: '2.0.0', state: 'built', build: '42' })).unchanged, true);
});

// ── Task 1.4: status ─────────────────────────────────────────────────────────────────────────

test('status answers each store\'s live, review, held, batch from its own live commit, owed and holds', async () => {
  const { root, c } = await imported();
  const status = await releaseStatus(root);
  const play = status.stores.play;
  assert.equal(play.live.version, '1.2.14');
  assert.equal(play.notesBase, short(c.E));
  assert.equal(play.inReview, null);
  assert.deepEqual(play.held.map((entry) => [entry.version, entry.state]), [['1.2.15', 'built']]);
  // From E, bundled paths only, merges excluded: not F (backend), not the merge commit.
  assert.deepEqual(play.batch.commits.map((entry) => entry.subject), ['feat: j', 'feat: i', 'feat: h', 'feat: g']);
  assert.equal(play.batch.empty, false);
  assert.equal(play.batchAge, daysFrom('2026-11-08'));
  assert.equal(play.owed.length, 3);
  const apple = status.stores['app-store'];
  assert.equal(apple.notesBase, short(c.A));
  assert.deepEqual(apple.inReview, { version: '1.2.13', state: 'in-review', since: '2026-12-01', days: 4 });
  assert.deepEqual(apple.held.map((entry) => entry.version), ['1.2.15']);
  assert.equal(apple.batch.count, 8);
  assert.equal(apple.owed.length, 1);
  assert.deepEqual(status.holds, [{ store: 'app-store', version: '1.2.13', since: '2026-12-01', paths: ['backend/'] }]);
  // No verdict: nothing that offers, schedules or ranks a build, at any depth.
  const keys = [];
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) { keys.push(key); walk(inner); }
  };
  walk(status);
  assert.deepEqual(keys.filter((key) => /offer|due|recommend|next/i.test(key)), []);
});

function daysFrom(date) {
  return Math.round((Date.parse('2026-12-05T00:00:00Z') - Date.parse(`${date}T00:00:00Z`)) / 86_400_000);
}

test('status --at stops the batch, --merge names the touched paths, and no ledger answers {ledger:false}', async () => {
  const { root, c } = await imported();
  const at = await releaseStatus(root, { at: c.H });
  assert.deepEqual(at.stores.play.batch.commits.map((entry) => entry.subject), ['feat: h', 'feat: g']);
  const merged = await releaseStatus(root, { merge: c.merge });
  assert.deepEqual(merged.touched, ['frontend/j.ts']);
  assert.deepEqual(merged.touchedHold, []);
  const { root: bare } = await repo();
  assert.deepEqual(await releaseStatus(bare), { ledger: false });
  const { status, json } = cli(bare, 'release', 'status');
  assert.equal(status, 0);
  assert.deepEqual(json, { ledger: false });
});

test('a hand-kept docs/RELEASES.md changelog is not the ledger: validate and status read it as absent', async () => {
  const { root } = await repo();
  await mkdir(path.join(root, 'docs'), { recursive: true });
  await writeFile(path.join(root, LEDGER), '# Releases\n\n## 1.4.0\n- Faster sync\n');
  assert.deepEqual(await validate(root), await validate(root, { releases: false }));
  assert.deepEqual(await releaseStatus(root), { ledger: false });
  const { status, json } = cli(root, 'release', 'status');
  assert.equal(status, 0);
  assert.deepEqual(json, { ledger: false });
});

test('a live commit git cannot resolve answers batch: null with the reason, never an empty batch', async () => {
  const { root } = await imported();
  const text = (await ledgerText(root)).replace(/\| 1\.2\.14 \| 28677986 \| [0-9a-f]{12} \|/, '| 1.2.14 | 28677986 | 0123456789ab |');
  await writeFile(path.join(root, LEDGER), text);
  const status = await releaseStatus(root);
  assert.equal(status.stores.play.batch, null);
  assert.match(status.stores.play.batchReason, /does not resolve in this clone/);
  assert.equal(status.stores['app-store'].batch.count, 8);
});

test('the CLI dispatches each verb, exits 1 on a refusal and leaves the ledger byte-identical', async () => {
  const { root, c } = await imported();
  const before = await ledgerText(root);
  const refused = cli(root, 'release', 'record', 'app-store', '1.2.15', 'submitted');
  assert.equal(refused.status, 1);
  assert.equal(refused.json.refuse, true);
  assert.equal(await ledgerText(root), before);
  const recorded = cli(root, 'release', 'record', 'play', '1.2.16', 'built', '--commit', c.I, '--build', '9', '--date', '2026-12-05');
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(recorded.json.recorded, true);
  const status = cli(root, 'release', 'status', '--at', c.H);
  assert.equal(status.json.stores.play.batch.count, 2);
  assert.equal(cli(root, 'release', 'record', 'play').status, 2);
});

// ── Task 2.1: notes-check ────────────────────────────────────────────────────────────────────

const NOTES = fileURLToPath(new URL('./fixtures/releases/notes-clean.md', import.meta.url));

async function notesRepo() {
  const { root, c } = await repo();
  await releaseInit(root, JSON.stringify(CONFIG));
  const clean = await readFile(NOTES, 'utf8');
  const check = async (text) => {
    await writeFile(path.join(root, 'notes.md'), text);
    return notesCheck(root, 'notes.md');
  };
  return { root, c, clean, check };
}

test('notes-check passes a clean two-store, five-locale file and counts each block', async () => {
  const { check, clean } = await notesRepo();
  const result = await check(clean);
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(Object.keys(result.stores.play), ['fr-CA', 'en-CA', 'en-US']);
  assert.deepEqual(Object.keys(result.stores['app-store']), ['fr-CA', 'en-US']);
  assert.equal(result.stores.play['en-CA'], [...'The full-screen menu now leaves the status bar visible.\nThe sign-out button stays above the gesture bar.'].length);
});

test('notes-check refuses each broken file, naming store and locale', async () => {
  const { check, clean } = await notesRepo();
  const refused = async (text, pattern) => {
    const result = await check(text);
    assert.equal(result.refuse, true, `expected a refusal for ${pattern}`);
    assert.match(result.reason, pattern);
    return result;
  };
  await refused(clean.replace(/<en-CA>[\s\S]*?<\/en-CA>\n/, ''), /Google Play en-CA: no `<en-CA>` block — declared in \*\*Locales:\*\*/);
  await refused(clean.replace('Le menu plein écran laisse maintenant la barre d\'état visible.\nLe bouton de déconnexion reste au-dessus de la barre de gestes.\n</fr-CA>', `${'é'.repeat(501)}\n</fr-CA>`), /Google Play fr-CA: 501 characters — Google Play takes at most 500/);
  const french = await refused(clean.replace('<fr-CA>', '<fr>').replace('</fr-CA>', '</fr>'), /Google Play fr: locale `fr` is not one of Google Play's listing codes .* Google Play spells it fr-CA or fr-FR/);
  assert.ok(french.problems.some((entry) => entry.store === 'play' && entry.locale === 'fr'));
  await refused(clean.replace(/### English \(U\.S\.\) \(en-US\)\n```text\n[\s\S]*?```\n/, ''), /App Store en-US: no localization — declared in \*\*Locales:\*\*/);
  await refused(clean.replace('The sign-out button stays', 'The **sign-out** button stays'), /Google Play en-CA: Markdown `\*\*`/);
  await refused(clean.replace('Le bouton de déconnexion reste au-dessus de la barre de gestes.\n```', 'Corrige B-767.\n```'), /App Store fr-CA: the internal id `B-767`/);
  await refused(clean.replace('<en-US>\nThe full', '<en-US>\nSee <b>this</b>. The full'), /Google Play en-US: HTML `<b>`/);
  await refused(clean.replace('stays above the gesture bar.\n```', 'stays above (frontend/menu.ts, 1a2b3c4d).\n```'), /App Store en-US: the commit-like token `1a2b3c4d`; App Store en-US: the path `frontend\/menu\.ts`/);
});

test('notes-check counts code points: 500 pass and 501 fail, an emoji counted as one', async () => {
  const { check, clean } = await notesRepo();
  const block = (body) => clean.replace(/<en-US>[\s\S]*?<\/en-US>/, `<en-US>\n${body}\n</en-US>`);
  const fits = await check(block(`${'a'.repeat(499)}😀`));
  assert.equal(fits.ok, true, fits.reason);
  assert.equal(fits.stores.play['en-US'], 500);
  assert.match((await check(block(`${'a'.repeat(500)}😀`))).reason, /Google Play en-US: 501 characters/);
});

// ── Task 2.2: bump ───────────────────────────────────────────────────────────────────────────

const PACKAGE = '{\n  "name": "app",\n  "version": "1.2.14",\n  "private": true\n}\n';

test('bump writes the JSON version file once and refuses another format, a lower version or a recorded one', async () => {
  const { root, c } = await repo();
  await releaseInit(root, JSON.stringify({ ...CONFIG, live: { play: { version: '1.2.14', commit: c.E }, 'app-store': { version: '1.2.13', commit: c.D } } }));
  await mkdir(path.join(root, 'shell'), { recursive: true });
  await writeFile(path.join(root, 'shell/package.json'), PACKAGE);
  assert.match((await releaseBump(root, '1.2.14')).reason, /Google Play 1\.2\.14 is already recorded at [0-9a-f]{12}/);
  assert.match((await releaseBump(root, '1.2.13.9')).reason, /1\.2\.13\.9 is not greater than every store's highest, 1\.2\.14/);
  assert.equal(await readFile(path.join(root, 'shell/package.json'), 'utf8'), PACKAGE);
  const bumped = await releaseBump(root, '1.3.0');
  assert.deepEqual(bumped, { bumped: true, file: 'shell/package.json', version: '1.3.0', previous: '1.2.14' });
  assert.equal(await readFile(path.join(root, 'shell/package.json'), 'utf8'), PACKAGE.replace('1.2.14', '1.3.0'));
  assert.equal((await releaseBump(root, '1.3.0')).unchanged, true);

  const { root: flutter } = await repo();
  await releaseInit(flutter, JSON.stringify({ ...CONFIG, versionFile: 'pubspec.yaml' }));
  await writeFile(path.join(flutter, 'pubspec.yaml'), 'version: 1.2.14+7\n');
  assert.match((await releaseBump(flutter, '1.3.0')).reason, /\*\*Version file:\*\* pubspec\.yaml is not a JSON file — bump it by hand/);
  assert.equal(await readFile(path.join(flutter, 'pubspec.yaml'), 'utf8'), 'version: 1.2.14+7\n');
});

// ── Task 2.3: owe and settle ─────────────────────────────────────────────────────────────────

// A unit of two plans on one branch: plan A's own rollout ends on a `(store)` step, its execution log
// carries a later step, and plan B's rollout follows — so the unit's last step lies past all of them.
const PLAN_A = 'docs/plans/2026-12-01-menu.md';
const PLAN_B = 'docs/plans/2026-12-02-menu-fixes.md';

function planText(title, rollout, logRollout = null) {
  return [`# ${title}`, '', '**Branch:** esq/menu', '', '**Origin:** main', '', '## Phases', '', '### Phase 1 — one', '- task', '',
    '## Rollout', ...rollout.map((step) => `- ${step}`), '', '## Execution log', '<!-- Appended by /esq:build -->', '',
    ...(logRollout ? ['### Phase 1 — completed 2026-12-03', '', '**Plan committed at:** abc1234', '', '**Rollout:**', ...logRollout.map((step) => `- ${step}`), ''] : [])].join('\n');
}

async function unitRepo() {
  const { root, c } = await repo();
  await releaseInit(root, JSON.stringify(CONFIG));
  await mkdir(path.join(root, 'docs/plans'), { recursive: true });
  await writeFile(path.join(root, PLAN_A), planText('Menu', ['Run the migration', '(store) The full-screen menu clears the status bar'], ['Restart the worker']));
  await writeFile(path.join(root, PLAN_B), planText('Menu fixes', ['(store: play) Two accounts: the second stays active', '(user) Install the APK and open the menu', 'Flush the cache']));
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', 'plan: menu']);
  return { root, c };
}

test('owe writes a (store) step with the resume past the unit\'s last step, once, and refuses any other step', async () => {
  const { root } = await unitRepo();
  const first = cli(root, 'release', 'owe', PLAN_A, '2');
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.json.created, true);
  assert.match(first.json.id, /^S-[0-9a-f]{6}$/);
  assert.deepEqual(first.json.stores, ['play', 'app-store']);
  // Steps: A's two, A's log step, B's three — six. Re-entry starts past every one of them.
  assert.equal(first.json.resume, `/esq:land ${PLAN_A} --from 7`);
  const second = cli(root, 'release', 'owe', PLAN_A, '4');
  assert.deepEqual(second.json.stores, ['play']);
  assert.equal(second.json.step, '4');
  const before = await ledgerText(root);
  const again = cli(root, 'release', 'owe', PLAN_A, '2');
  assert.equal(again.status, 0);
  assert.deepEqual({ created: again.json.created, id: again.json.id }, { created: false, id: first.json.id });
  for (const [step, pattern] of [['1', /step 1 is not tagged `\(store\)`/], ['5', /step 5 is not tagged `\(store\)` .* `\(user\) Install the APK/], ['7', /has 6 rollout steps; there is no step 7/]]) {
    const refused = cli(root, 'release', 'owe', PLAN_A, step);
    assert.equal(refused.status, 1);
    assert.match(refused.json.reason, pattern);
  }
  assert.equal(await ledgerText(root), before);
  const { ledger } = parseLedger(before);
  assert.deepEqual(ledger.owed.map((row) => [row.check, row.plan, row.step, row.resume]), [
    ['The full-screen menu clears the status bar', PLAN_A, '2', `/esq:land ${PLAN_A} --from 7`],
    ['Two accounts: the second stays active', PLAN_A, '4', `/esq:land ${PLAN_A} --from 7`],
  ]);

  // Settled out of order, each leaves the other's row intact, and a settled row is never deleted.
  const late = cli(root, 'release', 'settle', second.json.id, '--observed', 'build 2.0.0 (31): the second account stayed active', '--date', '2026-12-06');
  assert.equal(late.status, 0, late.stderr);
  let parsed = parseLedger(await ledgerText(root)).ledger;
  assert.deepEqual(parsed.owed.map((row) => row.id), [first.json.id]);
  assert.deepEqual(parsed.settled.map((row) => [row.id, row.settled, row.observed]), [[second.json.id, '2026-12-06', 'build 2.0.0 (31): the second account stayed active']]);
  assert.equal(cli(root, 'release', 'settle', first.json.id, '--observed', 'build 2.0.0 (31): the menu clears it').status, 0);
  parsed = parseLedger(await ledgerText(root)).ledger;
  assert.deepEqual(parsed.owed, []);
  assert.deepEqual(parsed.settled.map((row) => row.id), [second.json.id, first.json.id]);
  assert.match(cli(root, 'release', 'settle', 'S-000000', '--observed', 'x').json.reason, /no owed check S-000000/);
  assert.match(cli(root, 'release', 'settle', first.json.id, '--observed', 'x').json.reason, /was settled on 2026-12-05/);
  // A re-landing after settlement answers the settled row and owes nothing again.
  const relanded = cli(root, 'release', 'owe', PLAN_A, '2');
  assert.deepEqual({ created: relanded.json.created, owed: relanded.json.owed }, { created: false, owed: false });
});

test('owe after the merge, from a linked destination worktree with the branch deleted, numbers the same and writes there', async () => {
  const { root } = await repo();
  await releaseInit(root, JSON.stringify(CONFIG));
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', 'release: init']);
  git(root, ['checkout', '-q', '-b', 'esq/menu']);
  await mkdir(path.join(root, 'docs/plans'), { recursive: true });
  await writeFile(path.join(root, PLAN_A), planText('Menu', ['Run the migration', '(store) The full-screen menu clears the status bar'], ['Restart the worker']));
  await writeFile(path.join(root, PLAN_B), planText('Menu fixes', ['(store: play) Two accounts: the second stays active', '(user) Install the APK and open the menu', 'Flush the cache']));
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', 'plan: menu']);
  const destination = await mkdtemp(path.join(os.tmpdir(), 'esq-releases-dest-'));
  git(root, ['worktree', 'add', '-q', destination, 'main']);
  git(destination, ['merge', '-q', '--no-ff', '-m', 'merge: menu', 'esq/menu']);
  git(root, ['checkout', '-q', '--detach']);
  git(root, ['branch', '-q', '-D', 'esq/menu']);
  const source = await ledgerText(root);
  const owed = cli(destination, 'release', 'owe', PLAN_A, '2');
  assert.equal(owed.status, 0, owed.stderr);
  assert.equal(owed.json.step, '2');
  assert.equal(owed.json.resume, `/esq:land ${PLAN_A} --from 7`);
  assert.deepEqual(parseLedger(await ledgerText(destination)).ledger.owed.map((row) => row.id), [owed.json.id]);
  assert.equal(await ledgerText(root), source);
});

// ── The cut's deterministic sequence ─────────────────────────────────────────────────────────

async function cutRepo() {
  const { root, c } = await repo();
  const build = { play: 'touch BUILT-play-{ref}', 'app-store': 'touch BUILT-ios-{ref}' };
  await releaseInit(root, JSON.stringify({ ...CONFIG, build, live: { play: { version: '1.2.14', commit: c.E, date: '2026-11-29' }, 'app-store': { version: '1.2.14', commit: c.E, date: '2026-11-30' } } }));
  await writeFile(path.join(root, 'notes.md'), await readFile(NOTES, 'utf8'));
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', 'release: init']);
  return { root, c };
}

async function shipBoth(root, version, commit) {
  for (const store of ['play', 'app-store']) {
    const built = await releaseRecord(root, { store, version, state: 'built', commit });
    assert.equal(built.recorded, true, built.reason);
  }
  for (const state of ['submitted', 'live']) {
    for (const store of ['play', 'app-store']) assert.equal((await releaseRecord(root, { store, version, state })).recorded, true);
  }
}

test('a cut at HEAD: notes pass, the version moves once, both stores record one commit, and the next batch starts at the cut', async () => {
  const { root } = await cutRepo();
  const status = await releaseStatus(root);
  assert.deepEqual(status.stores.play.batch.commits.map((entry) => entry.subject), ['feat: j', 'feat: i', 'feat: h', 'feat: g']);
  assert.equal((await notesCheck(root, 'notes.md')).ok, true);
  await mkdir(path.join(root, 'shell'), { recursive: true });
  await writeFile(path.join(root, 'shell/package.json'), PACKAGE);
  assert.equal((await releaseBump(root, '2.0.0')).bumped, true);
  assert.equal((await releaseBump(root, '2.0.0')).unchanged, true);
  assert.equal((await readFile(path.join(root, 'shell/package.json'), 'utf8')).match(/2\.0\.0/g).length, 1);
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', 'release: cut 2.0.0']);
  const cut = git(root, ['rev-parse', 'HEAD']);
  await shipBoth(root, '2.0.0', cut);
  const { ledger } = parseLedger(await ledgerText(root));
  assert.deepEqual(['play', 'app-store'].map((store) => ledger.versions[store].find((entry) => entry.version === '2.0.0').commit), [short(cut), short(cut)]);
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', 'release: record 2.0.0']);
  await commitFile(root, 'frontend/k.ts', 'feat: k', 20);
  const next = await releaseStatus(root);
  for (const store of ['play', 'app-store']) {
    assert.equal(next.stores[store].notesBase, short(cut));
    assert.deepEqual(next.stores[store].batch.commits.map((entry) => entry.subject), ['feat: k']);
  }
  // No verb dispatched a build: the declared commands would have left their marker files.
  assert.deepEqual(git(root, ['ls-files', '--others', '--exclude-standard']).split('\n').filter((file) => file.startsWith('BUILT-')), []);
});

test('a cut at an earlier commit leaves the later commits in the next batch', async () => {
  const { root, c } = await cutRepo();
  const at = await releaseStatus(root, { at: c.H });
  assert.deepEqual(at.stores.play.batch.commits.map((entry) => entry.subject), ['feat: h', 'feat: g']);
  await shipBoth(root, '2.0.0', c.H);
  const next = await releaseStatus(root);
  assert.equal(next.stores['app-store'].notesBase, short(c.H));
  assert.deepEqual(next.stores.play.batch.commits.map((entry) => entry.subject), ['feat: j', 'feat: i']);
  assert.deepEqual(git(root, ['ls-files', '--others', '--exclude-standard']).split('\n').filter((file) => file.startsWith('BUILT-')), []);
});

// ── Task 1.5: validate ───────────────────────────────────────────────────────────────────────

test('validate holds the ledger, and answers byte-identically without one', async () => {
  const { root } = await repo();
  assert.deepEqual(await validate(root), await validate(root, { releases: false }));
  const { root: led } = await imported();
  const missing = await validate(led);
  assert.equal(missing.valid, false);
  assert.deepEqual(missing.findings.filter((finding) => finding.includes('RELEASES')).length, 2);
  assert.match(missing.findings.join('\n'), /owed S-[0-9a-f]{6} names plan docs\/plans\/2026-11-28-menu-full-screen\.md, which does not exist/);
  for (const plan of ['docs/plans/2026-11-28-menu-full-screen.md', 'docs/plans/2026-11-07-pushes-astray-fixes.md']) {
    await mkdir(path.dirname(path.join(led, plan)), { recursive: true });
    await writeFile(path.join(led, plan), '# A plan\n');
  }
  assert.equal((await validate(led)).valid, true);
  const text = await ledgerText(led);
  await writeFile(path.join(led, LEDGER), text.replace('| built |', '| shipped |').replace(/\| 1\.2\.15 \| 29263860 \| ([0-9a-f]{12}) \| internal \|/, '| 1.2.15 | 29263860 | $1 | submitted |'));
  const broken = (await validate(led)).findings.join('\n');
  assert.match(broken, /State `shipped` is not one of/);
  assert.match(broken, /2 versions pending review \(1\.2\.15, 1\.2\.13\) — at most one/);
});
