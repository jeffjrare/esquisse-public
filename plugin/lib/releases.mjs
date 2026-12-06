// ── The store-release ledger: docs/RELEASES.md ──────────────────────────────────────────────────
// What each app store has (live, in review, held), the device checks owed on the next store build,
// and the facts a cut reads. The CLI is the ledger's one writer: every table cell, state word and
// transition is decided here, never by a model. It holds facts only — no field, answer or refusal
// here says when to ship (D-the-owner-decides-when-to-cut).
//
// `git` is the one external process, and a project without the ledger never reaches it.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { link, mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { atomicWrite } from './markdown.mjs';

export const RELEASES_FILE = 'docs/RELEASES.md';

// The known stores. A third one is a code change on purpose: each store's notes format differs.
export const STORES = {
  play: { name: 'Google Play', mark: 'default' },
  'app-store': { name: 'App Store', mark: 'primary' },
};

// Each store's own listing-locale codes, as of the date below. A store adding a code makes `init`
// refuse a valid locale until this list is updated, and the refusal names the date.
export const LOCALES_AS_OF = '2026-12-05';
export const STORE_LOCALES = {
  play: ['af', 'am', 'ar', 'az-AZ', 'be', 'bg', 'bn-BD', 'ca', 'cs-CZ', 'da-DK', 'de-DE', 'el-GR', 'en-AU', 'en-CA', 'en-GB',
    'en-IN', 'en-SG', 'en-US', 'en-ZA', 'es-419', 'es-ES', 'es-US', 'et', 'eu-ES', 'fa', 'fa-AE', 'fa-AF', 'fa-IR', 'fi-FI',
    'fil', 'fr-CA', 'fr-FR', 'gl-ES', 'gu', 'hi-IN', 'hr', 'hu-HU', 'hy-AM', 'id', 'is-IS', 'it-IT', 'iw-IL', 'ja-JP', 'ka-GE',
    'kk', 'km-KH', 'kn-IN', 'ko-KR', 'ky-KG', 'lo-LA', 'lt', 'lv', 'mk-MK', 'ml-IN', 'mn-MN', 'mr-IN', 'ms', 'ms-MY', 'my-MM',
    'ne-NP', 'nl-NL', 'no-NO', 'pa', 'pl-PL', 'pt-BR', 'pt-PT', 'rm', 'ro', 'ru-RU', 'si-LK', 'sk', 'sl', 'sq', 'sr', 'sv-SE',
    'sw', 'ta-IN', 'te-IN', 'th', 'tr-TR', 'uk', 'ur', 'vi', 'zh-CN', 'zh-HK', 'zh-TW', 'zu'],
  'app-store': ['ar-SA', 'ca', 'cs', 'da', 'de-DE', 'el', 'en-AU', 'en-CA', 'en-GB', 'en-US', 'es-ES', 'es-MX', 'fi', 'fr-CA',
    'fr-FR', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'ko', 'ms', 'nl-NL', 'no', 'pl', 'pt-BR', 'pt-PT', 'ro', 'ru', 'sk', 'sv',
    'th', 'tr', 'uk', 'vi', 'zh-Hans', 'zh-Hant'],
};

// The closed state set and its legal transitions. `superseded` is never recorded: a version that
// goes `live` turns the store's previous live row to it, in the same write.
export const STATES = ['built', 'internal', 'submitted', 'in-review', 'rejected', 'approved', 'live', 'skipped', 'superseded'];
export const ENTRY_STATES = ['built', 'internal'];
export const TRANSITIONS = {
  built: ['internal', 'submitted', 'skipped'],
  internal: ['submitted', 'skipped'],
  submitted: ['in-review', 'approved', 'rejected', 'live'],
  'in-review': ['approved', 'rejected', 'live'],
  rejected: ['submitted', 'skipped'],
  approved: ['live'],
  live: [],
  skipped: [],
  superseded: [],
};
// Apple's "Waiting for Review" is `submitted`: both are a pending review (D-never-submit-over-a-review).
export const PENDING = new Set(['submitted', 'in-review']);
const HELD = new Set(['built', 'internal', 'approved']);

export const STORE_COLUMNS = ['Version', 'Build', 'Commit', 'State', 'History'];
export const OWED_HEADING = 'Owed on the next store build';
export const OWED_COLUMNS = ['ID', 'Check', 'Stores', 'Plan', 'Step', 'Resume'];
export const SETTLED_HEADING = 'Settled';
export const SETTLED_COLUMNS = ['ID', 'Check', 'Stores', 'Plan', 'Step', 'Settled', 'Observed'];
const CONFIG_FIELDS = ['Stores', 'Bundled paths', 'Hold while in review', 'Version file', 'Build', 'Notes', 'Locales'];
const DEFAULT_NOTES = 'docs/releases/<version>.md';
const EMPTY = '—';
const VERSION = /^\d+(?:\.\d+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const COMMIT_CELL = /^[0-9a-f]{7,40}$/;
const OWED_ID = /^S-[0-9a-f]{6}$/;
export const COMMIT_LENGTH = 12;

// ── small pure helpers ──────────────────────────────────────────────────────────────────────────

export function compareVersions(left, right) {
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return Math.sign(difference);
  }
  return 0;
}

export function today() {
  const seam = process.env.ESQ_TODAY;
  if (seam && DATE.test(seam)) return seam;
  return new Date().toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function splitRow(line) {
  const cells = [];
  let current = '';
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char === '\\' && body[index + 1] === '|') { current += '|'; index += 1; continue; }
    if (char === '|') { cells.push(current.trim()); current = ''; continue; }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

const cell = (value) => (value === null || value === undefined || value === '' ? EMPTY : String(value).replace(/\|/g, '\\|'));
const row = (cells) => `| ${cells.map(cell).join(' | ')} |`;
const blank = (value) => value === '' || value === EMPTY;
const unticked = (value) => value.trim().replace(/^`|`$/g, '').trim();
const list = (value) => (blank(value.trim()) ? [] : value.split(',').map(unticked).filter(Boolean));

// The locales a store declares, refused when not that store's own code, naming the store's codes
// for the same language when there are some (`fr` → `fr-CA`, `fr-FR`).
export function localeRefusal(store, code) {
  const known = STORE_LOCALES[store] ?? [];
  if (known.includes(code)) return null;
  const language = code.split(/[-_]/)[0].toLowerCase();
  const candidates = known.filter((entry) => entry.split('-')[0].toLowerCase() === language);
  const hint = candidates.length ? ` — ${STORES[store].name} spells it ${candidates.join(' or ')}` : '';
  return `locale \`${code}\` is not one of ${STORES[store].name}'s listing codes (list as of ${LOCALES_AS_OF})${hint}`;
}

// ── parse ─────────────────────────────────────────────────────────────────────────────────────

function parseHistory(text, where, errors) {
  if (blank(text)) return [];
  return text.split(' · ').map((part) => {
    const match = part.trim().match(/^([a-z-]+) (\d{4}-\d{2}-\d{2})(?: \((.*)\))?$/);
    if (!match) { errors.push(`${where}: History entry \`${part.trim()}\` is not \`<state> <YYYY-MM-DD>\``); return null; }
    if (!STATES.includes(match[1])) errors.push(`${where}: History state \`${match[1]}\` is not one of ${STATES.join(', ')}`);
    return { state: match[1], date: match[2], ...(match[3] ? { note: match[3] } : {}) };
  }).filter(Boolean);
}

function parseTable(lines, start, columns, where, errors) {
  let index = start;
  while (index < lines.length && !lines[index].trim().startsWith('|')) {
    if (/^#{1,2} /.test(lines[index])) break;
    index += 1;
  }
  if (index >= lines.length || !lines[index].trim().startsWith('|')) { errors.push(`${where}: no table`); return []; }
  const header = splitRow(lines[index]);
  if (header.join('|') !== columns.join('|')) {
    errors.push(`${where}: the table header is \`${header.join(' | ')}\`, expected \`${columns.join(' | ')}\``);
    return [];
  }
  const separator = splitRow(lines[index + 1] ?? '');
  if (separator.length !== columns.length || !separator.every((part) => /^:?-{3,}:?$/.test(part))) {
    errors.push(`${where}: malformed table separator`);
    return [];
  }
  const rows = [];
  for (let at = index + 2; at < lines.length && lines[at].trim().startsWith('|'); at += 1) {
    const cells = splitRow(lines[at]);
    if (cells.length !== columns.length) { errors.push(`${where}, line ${at + 1}: ${cells.length} cells, expected ${columns.length}`); continue; }
    rows.push({ line: at + 1, cells });
  }
  return rows;
}

function parseLocales(value, stores, errors) {
  const locales = {};
  if (blank(value.trim())) return locales;
  for (const part of value.split(' · ')) {
    const match = part.trim().match(/^([a-z-]+):\s*(.+)$/);
    if (!match) { errors.push(`**Locales:** \`${part.trim()}\` is not \`<store>: <code>, …\``); continue; }
    const store = match[1];
    if (!STORES[store]) { errors.push(`**Locales:** unknown store \`${store}\` — known: ${Object.keys(STORES).join(', ')}`); continue; }
    if (!stores.includes(store)) errors.push(`**Locales:** store \`${store}\` is not in **Stores:**`);
    const codes = match[2].split(',').map((entry) => entry.trim().replace(/\s*\((?:default|primary)\)$/, ''));
    for (const code of codes) {
      const refusal = localeRefusal(store, code);
      if (refusal) errors.push(`**Locales:** ${refusal}`);
    }
    locales[store] = codes;
  }
  return locales;
}

// The ledger as data plus every error found. Writers refuse when `errors` is non-empty; `esq
// validate` reports them. Nothing is thrown for a malformed cell.
export function parseLedger(text) {
  const errors = [];
  const lines = text.split('\n');
  const fields = {};
  let build = null;
  for (let index = 0; index < lines.length; index += 1) {
    if (/^## /.test(lines[index])) break;
    const match = lines[index].match(/^\*\*([^*]+):\*\*\s*(.*)$/);
    if (!match || !CONFIG_FIELDS.includes(match[1])) continue;
    fields[match[1]] = match[2].trim();
    if (match[1] === 'Build' && blank(match[2].trim())) {
      build = {};
      for (let at = index + 1; at < lines.length && /^- /.test(lines[at]); at += 1) {
        const entry = lines[at].match(/^- ([a-z-]+): (.+)$/);
        if (!entry) { errors.push(`**Build:** line ${at + 1} is not \`- <store>: <command>\``); continue; }
        build[entry[1]] = entry[2].trim();
      }
    }
  }
  if (fields.Stores === undefined) errors.push('no **Stores:** field');
  const stores = list(fields.Stores ?? '');
  for (const store of stores) if (!STORES[store]) errors.push(`**Stores:** unknown store \`${store}\` — known: ${Object.keys(STORES).join(', ')}`);
  for (const store of Object.keys(build ?? {})) if (!stores.includes(store)) errors.push(`**Build:** store \`${store}\` is not in **Stores:**`);
  const ledger = {
    stores,
    bundledPaths: list(fields['Bundled paths'] ?? ''),
    holdPaths: list(fields['Hold while in review'] ?? ''),
    versionFile: blank((fields['Version file'] ?? '').trim()) ? null : unticked(fields['Version file']),
    build: build ?? {},
    notes: blank((fields.Notes ?? '').trim()) ? DEFAULT_NOTES : unticked(fields.Notes),
    locales: parseLocales(fields.Locales ?? '', stores, errors),
    versions: {},
    owed: [],
    settled: [],
  };

  const headings = new Map();
  lines.forEach((line, index) => {
    const match = line.match(/^## (.+?)\s*$/);
    if (match) headings.set(match[1], index);
  });
  for (const store of stores.filter((name) => STORES[name])) {
    const where = `## ${STORES[store].name}`;
    ledger.versions[store] = [];
    if (!headings.has(STORES[store].name)) { errors.push(`no \`${where}\` table`); continue; }
    for (const { line, cells } of parseTable(lines, headings.get(STORES[store].name) + 1, STORE_COLUMNS, where, errors)) {
      const [version, buildCell, commit, state, history] = cells;
      const at = `${where}, line ${line}`;
      if (!VERSION.test(version)) errors.push(`${at}: Version \`${version}\` is not a dotted number`);
      if (!blank(buildCell) && !/^\d+$/.test(buildCell)) errors.push(`${at}: Build \`${buildCell}\` is not a number`);
      if (!blank(commit) && !COMMIT_CELL.test(commit)) errors.push(`${at}: Commit \`${commit}\` is not a commit hash`);
      if (!STATES.includes(state)) errors.push(`${at}: State \`${state}\` is not one of ${STATES.join(', ')}`);
      if (ledger.versions[store].some((entry) => entry.version === version)) errors.push(`${at}: version ${version} appears twice`);
      ledger.versions[store].push({ version, build: blank(buildCell) ? '' : buildCell, commit: blank(commit) ? '' : commit, state, history: parseHistory(history, at, errors) });
    }
  }
  if (!headings.has(OWED_HEADING)) errors.push(`no \`## ${OWED_HEADING}\` table`);
  else {
    for (const { line, cells } of parseTable(lines, headings.get(OWED_HEADING) + 1, OWED_COLUMNS, `## ${OWED_HEADING}`, errors)) {
      const [id, check, storesCell, plan, step, resume] = cells;
      const at = `## ${OWED_HEADING}, line ${line}`;
      if (!OWED_ID.test(id)) errors.push(`${at}: ID \`${id}\` is not S-<6 hex>`);
      const named = list(storesCell);
      for (const store of named) if (!stores.includes(store)) errors.push(`${at}: store \`${store}\` is not in **Stores:**`);
      ledger.owed.push({ id, check, stores: named, plan: blank(plan) ? '' : unticked(plan), step: blank(step) ? '' : step, resume: blank(resume) ? '' : unticked(resume) });
    }
  }
  if (headings.has(SETTLED_HEADING)) {
    for (const { cells } of parseTable(lines, headings.get(SETTLED_HEADING) + 1, SETTLED_COLUMNS, `## ${SETTLED_HEADING}`, errors)) {
      const [id, check, storesCell, plan, step, settled, observed] = cells;
      ledger.settled.push({ id, check, stores: list(storesCell), plan: blank(plan) ? '' : unticked(plan), step: blank(step) ? '' : step, settled, observed });
    }
  }
  for (const store of Object.keys(ledger.versions)) {
    const pending = ledger.versions[store].filter((entry) => PENDING.has(entry.state));
    if (pending.length > 1) errors.push(`## ${STORES[store].name}: ${pending.length} versions pending review (${pending.map((entry) => entry.version).join(', ')}) — at most one`);
    const live = ledger.versions[store].filter((entry) => entry.state === 'live');
    if (live.length > 1) errors.push(`## ${STORES[store].name}: ${live.length} versions live (${live.map((entry) => entry.version).join(', ')}) — at most one`);
  }
  return { ledger, errors };
}

// ── render ────────────────────────────────────────────────────────────────────────────────────

const ticked = (values) => (values.length ? values.map((value) => `\`${value}\``).join(', ') : EMPTY);
const historyCell = (history) => (history.length ? history.map((entry) => `${entry.state} ${entry.date}${entry.note ? ` (${entry.note})` : ''}`).join(' · ') : EMPTY);

export function renderLedger(ledger) {
  const out = ['# Releases', '', '<!-- Written by `esq release`. The config fields may be edited by hand; the tables never. -->', ''];
  out.push(`**Stores:** ${ledger.stores.join(', ')}`, '');
  out.push(`**Bundled paths:** ${ticked(ledger.bundledPaths)}`, '');
  out.push(`**Hold while in review:** ${ticked(ledger.holdPaths)}`, '');
  out.push(`**Version file:** ${ledger.versionFile ? `\`${ledger.versionFile}\`` : EMPTY}`, '');
  const builds = ledger.stores.filter((store) => ledger.build[store]);
  if (builds.length) out.push('**Build:**', ...builds.map((store) => `- ${store}: ${ledger.build[store]}`), '');
  else out.push(`**Build:** ${EMPTY}`, '');
  out.push(`**Notes:** \`${ledger.notes}\``, '');
  const locales = ledger.stores.filter((store) => (ledger.locales[store] ?? []).length)
    .map((store) => `${store}: ${ledger.locales[store].map((code, index) => (index === 0 ? `${code} (${STORES[store].mark})` : code)).join(', ')}`);
  out.push(`**Locales:** ${locales.length ? locales.join(' · ') : EMPTY}`, '');
  for (const store of ledger.stores) {
    out.push(`## ${STORES[store].name}`, '', row(STORE_COLUMNS), row(STORE_COLUMNS.map(() => '---')));
    const versions = [...(ledger.versions[store] ?? [])].sort((a, b) => compareVersions(b.version, a.version));
    for (const entry of versions) out.push(row([entry.version, entry.build, entry.commit, entry.state, historyCell(entry.history)]));
    out.push('');
  }
  out.push(`## ${OWED_HEADING}`, '', row(OWED_COLUMNS), row(OWED_COLUMNS.map(() => '---')));
  for (const entry of ledger.owed) out.push(row([entry.id, entry.check, entry.stores.join(', '), entry.plan ? `\`${entry.plan}\`` : '', entry.step, entry.resume ? `\`${entry.resume}\`` : '']));
  out.push('', `## ${SETTLED_HEADING}`, '', row(SETTLED_COLUMNS), row(SETTLED_COLUMNS.map(() => '---')));
  for (const entry of ledger.settled) out.push(row([entry.id, entry.check, entry.stores.join(', '), entry.plan ? `\`${entry.plan}\`` : '', entry.step, entry.settled, entry.observed]));
  out.push('');
  return out.join('\n');
}

// ── read and write ────────────────────────────────────────────────────────────────────────────

// The ledger is esq's when it carries the two lines `esq release init` always writes, never on its
// name alone: a hand-kept changelog shares the name, and every reader but `init` treats one as absent.
export const isReleasesLedger = (text) => /^\*\*Stores:\*\* /m.test(text) && /^## Owed on the next store build\s*$/m.test(text);

export async function readLedgerText(repository) {
  try { return await readFile(path.join(repository, RELEASES_FILE), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// Every write of an existing ledger goes through `atomicWrite`. A new one is created exclusively:
// the temp file is hard-linked into place, which fails if the ledger appeared meanwhile, so a
// concurrent `init` can never overwrite one.
export async function writeLedger(repository, ledger, { create = false } = {}) {
  const file = path.join(repository, RELEASES_FILE);
  const content = renderLedger(ledger);
  if (!create) return atomicWrite(file, content);
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  await writeFile(temporary, content, 'utf8');
  try { await link(temporary, file); }
  finally { await unlink(temporary).catch(() => {}); }
}

// ── git ───────────────────────────────────────────────────────────────────────────────────────

function gitText(repository, args) {
  try {
    return execFileSync('git', ['-C', repository, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  } catch { return null; }
}

export function repositoryRoot(root) {
  const top = gitText(root, ['rev-parse', '--show-toplevel']);
  return top === null ? null : top.trim();
}

// A commit stored in the ledger: resolved at write time, kept as a 12-hex abbreviation.
export function resolveCommit(repository, value) {
  if (typeof value !== 'string' || value.trim() === '' || value.startsWith('-')) return null;
  const oid = gitText(repository, ['rev-parse', '--verify', '--quiet', `${value.trim()}^{commit}`]);
  return oid ? oid.trim().slice(0, COMMIT_LENGTH) : null;
}

function refusal(reason) {
  return { refuse: true, reason };
}

async function loadLedger(repository, verb) {
  const text = await readLedgerText(repository);
  if (text === null) return { refused: refusal(`esq release ${verb}: no ${RELEASES_FILE} — run \`esq release init\` first. Nothing was written.`) };
  const { ledger, errors } = parseLedger(text);
  if (errors.length) return { refused: refusal(`esq release ${verb}: ${RELEASES_FILE} does not parse — ${errors[0]}${errors.length > 1 ? ` (and ${errors.length - 1} more; run \`esq validate\`)` : ''}. Nothing was written.`) };
  return { ledger };
}

export const owedId = (plan, text) => `S-${createHash('sha1').update(`${plan}\n${text}`).digest('hex').slice(0, 6)}`;

// ── init ──────────────────────────────────────────────────────────────────────────────────────

const INIT_KEYS = ['stores', 'bundledPaths', 'holdPaths', 'versionFile', 'build', 'notes', 'locales', 'live'];
const LIVE_KEYS = ['version', 'commit', 'build', 'date'];

export async function releaseInit(root, json) {
  const repository = repositoryRoot(root);
  if (!repository) return refusal('esq release init: not inside a git working tree. Nothing was written.');
  const fail = (reason) => refusal(`esq release init: ${reason}. Nothing was written.`);
  if (await readLedgerText(repository) !== null) return fail(`${RELEASES_FILE} already exists`);
  let value;
  try { value = JSON.parse(json); } catch (error) { return fail(`invalid JSON — ${error.message}`); }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail('the payload must be one object');
  for (const key of Object.keys(value)) if (!INIT_KEYS.includes(key)) return fail(`unknown key "${key}" — accepted: ${INIT_KEYS.join(', ')}`);
  const stores = value.stores;
  if (!Array.isArray(stores) || stores.length === 0) return fail('"stores" must be a non-empty array');
  for (const store of stores) if (!STORES[store]) return fail(`unknown store \`${store}\` — known: ${Object.keys(STORES).join(', ')}`);
  if (new Set(stores).size !== stores.length) return fail('"stores" names a store twice');
  const paths = (key) => {
    const entries = value[key] ?? [];
    if (!Array.isArray(entries) || !entries.every((entry) => typeof entry === 'string' && entry.trim() !== '' && !/[`,|]/.test(entry))) return null;
    return entries.map((entry) => entry.trim());
  };
  const bundledPaths = paths('bundledPaths');
  const holdPaths = paths('holdPaths');
  if (bundledPaths === null) return fail('"bundledPaths" must be an array of repository paths');
  if (holdPaths === null) return fail('"holdPaths" must be an array of repository paths');
  if (value.versionFile !== undefined && (typeof value.versionFile !== 'string' || /[`|]/.test(value.versionFile))) return fail('"versionFile" must be a repository path');
  const build = value.build ?? {};
  if (typeof build !== 'object' || Array.isArray(build)) return fail('"build" must be an object of store → command');
  for (const [store, command] of Object.entries(build)) {
    if (!stores.includes(store)) return fail(`"build" names store \`${store}\`, not in "stores"`);
    if (typeof command !== 'string' || command.trim() === '' || /[\n\r]/.test(command)) return fail(`"build".${store} must be a one-line command`);
  }
  if (value.notes !== undefined && (typeof value.notes !== 'string' || /[`|\n]/.test(value.notes))) return fail('"notes" must be a path pattern');
  const locales = value.locales ?? {};
  if (typeof locales !== 'object' || Array.isArray(locales)) return fail('"locales" must be an object of store → [codes], the default first');
  for (const [store, codes] of Object.entries(locales)) {
    if (!stores.includes(store)) return fail(`"locales" names store \`${store}\`, not in "stores"`);
    if (!Array.isArray(codes) || codes.length === 0) return fail(`"locales".${store} must be a non-empty array`);
    for (const code of codes) {
      const problem = typeof code === 'string' ? localeRefusal(store, code) : 'a locale must be a string';
      if (problem) return fail(`${STORES[store].name}: ${problem}`);
    }
  }
  const ledger = {
    stores,
    bundledPaths,
    holdPaths,
    versionFile: value.versionFile ? value.versionFile.trim() : null,
    build: Object.fromEntries(Object.entries(build).map(([store, command]) => [store, command.trim()])),
    notes: value.notes ? value.notes.trim() : DEFAULT_NOTES,
    locales,
    versions: Object.fromEntries(stores.map((store) => [store, []])),
    owed: [],
    settled: [],
  };
  const live = value.live ?? {};
  if (typeof live !== 'object' || Array.isArray(live)) return fail('"live" must be an object of store → {version, commit, build?, date?}');
  for (const [store, entry] of Object.entries(live)) {
    if (!stores.includes(store)) return fail(`"live" names store \`${store}\`, not in "stores"`);
    if (entry === null || typeof entry !== 'object') return fail(`"live".${store} must be an object`);
    for (const key of Object.keys(entry)) if (!LIVE_KEYS.includes(key)) return fail(`"live".${store}: unknown key "${key}" — accepted: ${LIVE_KEYS.join(', ')}`);
    if (!VERSION.test(entry.version ?? '')) return fail(`"live".${store}.version must be a dotted number`);
    const commit = resolveCommit(repository, entry.commit);
    if (!commit) return fail(`"live".${store}.commit ${JSON.stringify(entry.commit ?? null)} does not resolve to a commit`);
    if (entry.build !== undefined && !/^\d+$/.test(String(entry.build))) return fail(`"live".${store}.build must be a number`);
    const date = entry.date ?? today();
    if (!DATE.test(date)) return fail(`"live".${store}.date must be YYYY-MM-DD`);
    ledger.versions[store].push({ version: entry.version, build: entry.build === undefined ? '' : String(entry.build), commit, state: 'live', history: [{ state: 'live', date }] });
  }
  const crossed = crossStoreConflict(ledger);
  if (crossed) return fail(crossed);
  await writeLedger(repository, ledger, { create: true });
  return { initialized: true, file: RELEASES_FILE, stores, live: Object.fromEntries(Object.entries(ledger.versions).map(([store, rows]) => [store, rows[0]?.version ?? null])) };
}

function crossStoreConflict(ledger) {
  const seen = new Map();
  for (const store of ledger.stores) {
    for (const entry of ledger.versions[store] ?? []) {
      if (!entry.commit) continue;
      const prior = seen.get(entry.version);
      if (prior && !sameCommit(prior.commit, entry.commit)) return `version ${entry.version} is ${prior.store} at ${prior.commit} and ${store} at ${entry.commit} — one version is one commit across stores`;
      if (!prior) seen.set(entry.version, { store, commit: entry.commit });
    }
  }
  return null;
}

const sameCommit = (a, b) => a.startsWith(b) || b.startsWith(a);

// ── import ────────────────────────────────────────────────────────────────────────────────────

// The legacy state lexicon: each comma-separated segment (commas in parentheses excepted) of a state cell is matched on its leading
// words, and the cell's state is the last segment that maps. `live (superseded)` — with or without a
// date between the two words — is one entry. A cell no segment maps is refused, never guessed.
const LEXICON = [
  [/^live\b[^,]*\(superseded\)/i, 'superseded'],
  [/^in[ -]review\b/i, 'in-review'],
  [/^built\b/i, 'built'],
  [/^internal\b/i, 'internal'],
  [/^submitted\b/i, 'submitted'],
  [/^rejected\b/i, 'rejected'],
  [/^approved\b/i, 'approved'],
  [/^live\b/i, 'live'],
  [/^skipped\b/i, 'skipped'],
];

export function legacyState(text) {
  let state = null;
  // Commas inside parentheses are the cell's aside, never a segment boundary.
  const segments = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(') depth += 1;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) { segments.push(current); current = ''; continue; }
    current += char;
  }
  segments.push(current);
  for (const segment of segments) {
    const trimmed = segment.trim();
    const found = LEXICON.find(([pattern]) => pattern.test(trimmed));
    if (found) state = found[1];
  }
  return state;
}

const LEGACY_STORE = [[/google play|\bplay\b|android/i, 'play'], [/app store|\bios\b|apple|testflight/i, 'app-store']];
const LEGACY_OWED_STORE = [[/^(?:both|all)$/i, null], [/^(?:android|play|google play)$/i, 'play'], [/^(?:ios|app store|app-store|apple)$/i, 'app-store']];
const LEGACY_CLOSE = /^`?\/esq:land (\S+) --from (\d+)`?$/;

function legacyTables(lines) {
  const sections = [];
  let heading = null;
  lines.forEach((line, index) => {
    const match = line.match(/^#{2,3} (.+?)\s*$/);
    if (match) { heading = { text: match[1], line: index + 1, table: null }; sections.push(heading); return; }
    if (heading && heading.table === null && line.trim().startsWith('|')) {
      const header = splitRow(line);
      const rows = [];
      let at = index + 2;
      for (; at < lines.length && lines[at].trim().startsWith('|'); at += 1) rows.push({ line: at + 1, cells: splitRow(lines[at]) });
      heading.table = { header, rows };
    }
  });
  return sections.filter((section) => section.table);
}

export async function releaseImport(root, legacyPath) {
  const repository = repositoryRoot(root);
  if (!repository) return refusal('esq release import: not inside a git working tree. Nothing was written.');
  const fail = (reason) => refusal(`esq release import: ${reason}. Nothing was written.`);
  const loaded = await loadLedger(repository, 'import');
  if (loaded.refused) return loaded.refused;
  const { ledger } = loaded;
  if (Object.values(ledger.versions).some((rows) => rows.length > 0) || ledger.owed.length || ledger.settled.length) {
    return fail(`${RELEASES_FILE} already holds rows — import needs an initialized, empty ledger (\`esq release init\` with no "live")`);
  }
  let text;
  try { text = await readFile(path.resolve(root, legacyPath), 'utf8'); }
  catch (error) { return fail(`cannot read ${legacyPath} — ${error.code ?? error.message}`); }
  const lines = text.split('\n');
  const imported = Object.fromEntries(ledger.stores.map((store) => [store, []]));
  let owedRows = 0;
  for (const section of legacyTables(lines)) {
    const { header, rows } = section.table;
    const column = (...names) => header.findIndex((name) => names.some((candidate) => candidate.toLowerCase() === name.toLowerCase()));
    if (/owed/i.test(section.text) && column('Check') >= 0) {
      const checkAt = column('Check');
      const storeAt = column('Store', 'Stores');
      const closeAt = column('Close with', 'Resume');
      if (storeAt < 0 || closeAt < 0) return fail(`the owed table under \`${section.text}\` (line ${section.line}) needs Store and Close with columns`);
      for (const { line, cells } of rows) {
        const check = cells[checkAt] ?? '';
        const storeCell = (cells[storeAt] ?? '').trim();
        const mapped = LEGACY_OWED_STORE.find(([pattern]) => pattern.test(storeCell));
        if (!mapped) return fail(`line ${line}: store \`${storeCell}\` is not both, Android or iOS`);
        const stores = mapped[1] === null ? [...ledger.stores] : [mapped[1]];
        if (!stores.every((store) => ledger.stores.includes(store))) return fail(`line ${line}: store \`${storeCell}\` is not in **Stores:**`);
        const close = (cells[closeAt] ?? '').trim();
        let plan = '';
        let step = '';
        let resume = '';
        if (!blank(close)) {
          const match = close.match(LEGACY_CLOSE);
          if (!match) return fail(`line ${line}: Close with \`${close}\` is not \`/esq:land <plan> --from <n>\` or —`);
          plan = match[1];
          step = String(Number(match[2]) - 1);
          resume = `/esq:land ${match[1]} --from ${match[2]}`;
        }
        ledger.owed.push({ id: owedId(plan, check), check, stores, plan, step, resume });
        owedRows += 1;
      }
      continue;
    }
    const versionAt = column('Version');
    const stateAt = column('State');
    if (versionAt < 0 || stateAt < 0) continue;
    const storeMatch = LEGACY_STORE.find(([pattern]) => pattern.test(section.text));
    if (!storeMatch) return fail(`the table under \`${section.text}\` (line ${section.line}) names no known store in its heading`);
    const store = storeMatch[1];
    if (!ledger.stores.includes(store)) return fail(`the table under \`${section.text}\` (line ${section.line}) is ${STORES[store].name}, not in **Stores:**`);
    const buildAt = column('Build', 'versionCode');
    const commitAt = column('Commit', 'main');
    const builtAt = column('Built');
    for (const { line, cells } of rows) {
      const version = (cells[versionAt] ?? '').trim();
      if (!VERSION.test(version)) return fail(`line ${line}: Version \`${version}\` is not a dotted number`);
      const stateCell = (cells[stateAt] ?? '').trim();
      const state = legacyState(stateCell);
      if (!state) return fail(`line ${line}: State \`${stateCell}\` maps to none of ${LEXICON.map(([, name]) => name).filter((name, index, all) => all.indexOf(name) === index).join(', ')}`);
      const buildCell = buildAt < 0 ? '' : (cells[buildAt] ?? '').trim();
      if (!blank(buildCell) && !/^\d+$/.test(buildCell)) return fail(`line ${line}: build \`${buildCell}\` is not a number`);
      const commitCell = commitAt < 0 ? '' : (cells[commitAt] ?? '').trim();
      let commit = '';
      if (!blank(commitCell)) {
        commit = resolveCommit(repository, commitCell);
        if (!commit) return fail(`line ${line}: commit \`${commitCell}\` does not resolve in this repository`);
      }
      const built = builtAt < 0 ? '' : (cells[builtAt] ?? '').trim();
      const history = [];
      if (DATE.test(built)) history.push({ state: 'built', date: built });
      const dates = stateCell.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      const stamp = dates.at(-1) ?? (DATE.test(built) ? built : null);
      if (state !== 'built' && stamp) history.push({ state, date: stamp });
      if (imported[store].some((entry) => entry.version === version)) return fail(`line ${line}: version ${version} appears twice for ${STORES[store].name}`);
      imported[store].push({ version, build: blank(buildCell) ? '' : buildCell, commit, state, history });
    }
  }
  for (const store of ledger.stores) {
    const pending = imported[store].filter((entry) => PENDING.has(entry.state));
    if (pending.length > 1) return fail(`${STORES[store].name} would have ${pending.length} versions pending review (${pending.map((entry) => entry.version).join(', ')})`);
    const live = imported[store].filter((entry) => entry.state === 'live');
    if (live.length > 1) return fail(`${STORES[store].name} would have ${live.length} versions live (${live.map((entry) => entry.version).join(', ')})`);
  }
  // History is imported as it happened, a version split across two commits included: the one-commit
  // rule guards every new write (`record`), never the record of the past it exists to prevent.
  ledger.versions = imported;
  await writeLedger(repository, ledger);
  return { imported: true, file: RELEASES_FILE, versions: Object.fromEntries(ledger.stores.map((store) => [store, imported[store].length])), owed: owedRows };
}

// ── record ────────────────────────────────────────────────────────────────────────────────────

export async function releaseRecord(root, { store, version, state, build = null, commit = null, date = null, note = null }) {
  const repository = repositoryRoot(root);
  if (!repository) return refusal('esq release record: not inside a git working tree. Nothing was written.');
  const fail = (reason) => refusal(`esq release record: ${reason}. Nothing was written.`);
  const loaded = await loadLedger(repository, 'record');
  if (loaded.refused) return loaded.refused;
  const { ledger } = loaded;
  if (!ledger.stores.includes(store)) return fail(`store \`${store}\` is not in **Stores:** (${ledger.stores.join(', ')})`);
  if (!VERSION.test(version ?? '')) return fail(`version \`${version}\` is not a dotted number`);
  if (!STATES.includes(state) || state === 'superseded') return fail(`state \`${state}\` is not one of ${STATES.filter((name) => name !== 'superseded').join(', ')}`);
  if (build !== null && !/^\d+$/.test(build)) return fail(`--build \`${build}\` is not a number`);
  const when = date ?? today();
  if (!DATE.test(when)) return fail('--date must be YYYY-MM-DD');
  if (note !== null && (note.trim() === '' || /[|·()\n\r]/.test(note))) return fail('--note must be one line without `|`, `·` or parentheses');
  let resolved = null;
  if (commit !== null) {
    resolved = resolveCommit(repository, commit);
    if (!resolved) return fail(`--commit \`${commit}\` does not resolve to a commit`);
  }
  const rows = ledger.versions[store];
  const existing = rows.find((entry) => entry.version === version);
  // One version is one commit across stores, checked before anything about this store.
  const effective = resolved ?? existing?.commit ?? '';
  if (effective) {
    for (const other of ledger.stores) {
      if (other === store) continue;
      const twin = ledger.versions[other].find((entry) => entry.version === version);
      if (twin?.commit && !sameCommit(twin.commit, effective)) return fail(`${STORES[other].name} ${version} is at ${twin.commit}, not ${effective} — one version is one commit across stores`);
    }
  }
  if (PENDING.has(state)) {
    const pending = rows.find((entry) => entry.version !== version && PENDING.has(entry.state));
    if (pending) {
      const since = pending.history.at(-1)?.date;
      return fail(`${STORES[store].name} ${pending.version} is ${pending.state}${since ? ` since ${since}` : ''} — a store takes one review at a time`);
    }
  }
  let created = false;
  let target = existing;
  if (!existing) {
    if (!ENTRY_STATES.includes(state)) return fail(`${STORES[store].name} has no ${version} — a new version enters as ${ENTRY_STATES.join(' or ')}`);
    const highest = rows.reduce((top, entry) => (top === null || compareVersions(entry.version, top) > 0 ? entry.version : top), null);
    if (highest !== null && compareVersions(version, highest) <= 0) return fail(`${version} is not greater than ${STORES[store].name}'s highest, ${highest}`);
    target = { version, build: '', commit: '', state, history: [] };
    created = true;
  } else if (existing.state !== state && !TRANSITIONS[existing.state].includes(state)) {
    const legal = TRANSITIONS[existing.state];
    return fail(`${STORES[store].name} ${version} is ${existing.state}; ${existing.state} → ${state} is not a legal transition${legal.length ? ` (legal: ${legal.join(', ')})` : ''}`);
  }
  // A filled Build or Commit cell never changes; a blank one is filled.
  if (build !== null && target.build && target.build !== build) return fail(`${STORES[store].name} ${version}'s Build is ${target.build}, not ${build} — a filled cell is never changed`);
  if (resolved !== null && target.commit && !sameCommit(target.commit, resolved)) return fail(`${STORES[store].name} ${version}'s Commit is ${target.commit}, not ${resolved} — a filled cell is never changed`);
  const filled = [];
  if (build !== null && !target.build) { target.build = build; filled.push('build'); }
  if (resolved !== null && !target.commit) { target.commit = resolved; filled.push('commit'); }
  const transitioned = created || target.state !== state;
  let superseded = null;
  if (transitioned) {
    target.state = state;
    target.history.push({ state, date: when, ...(note ? { note } : {}) });
    if (state === 'live') {
      const previous = rows.find((entry) => entry !== target && entry.state === 'live');
      if (previous) {
        previous.state = 'superseded';
        previous.history.push({ state: 'superseded', date: when });
        superseded = previous.version;
      }
    }
  }
  if (created) rows.push(target);
  if (!transitioned && filled.length === 0) return { recorded: false, unchanged: true, store, version, state };
  await writeLedger(repository, ledger);
  return { recorded: true, store, version, state, created, filled, superseded };
}

// ── status ────────────────────────────────────────────────────────────────────────────────────

const lastDate = (entry) => entry.history.at(-1)?.date ?? null;
const underPath = (file, prefix) => {
  const base = prefix.replace(/\/+$/, '');
  return file === base || file.startsWith(`${base}/`);
};

function batchFor(repository, live, at, paths) {
  const range = live ? `${live}..${at}` : at;
  const log = gitText(repository, ['log', '--no-merges', '--format=%H%x09%ct%x09%s', range, '--', ...paths]);
  if (log === null) return null;
  const commits = log.split('\n').filter(Boolean).map((line) => {
    const [sha, seconds, ...subject] = line.split('\t');
    return { sha: sha.slice(0, COMMIT_LENGTH), date: new Date(Number(seconds) * 1000).toISOString().slice(0, 10), subject: subject.join('\t') };
  });
  return { count: commits.length, empty: commits.length === 0, commits };
}

// Facts only: the answer carries no key that proposes, schedules or ranks a build.
export async function releaseStatus(root, { at = null, merge = null } = {}) {
  const local = await readLedgerText(root);
  if (local === null || !isReleasesLedger(local)) return { ledger: false };
  const repository = repositoryRoot(root) ?? root;
  const { ledger, errors } = parseLedger(local);
  if (errors.length) throw new Error(`${RELEASES_FILE} does not parse — ${errors[0]}`);
  const stop = gitText(repository, ['rev-parse', '--verify', '--quiet', `${at ?? 'HEAD'}^{commit}`]);
  if (!stop) throw new Error(`--at ${at ?? 'HEAD'} does not resolve to a commit`);
  const atOid = stop.trim();
  const day = today();
  const batches = new Map();
  const stores = {};
  const holds = [];
  for (const store of ledger.stores) {
    const rows = ledger.versions[store];
    const liveRow = rows.find((entry) => entry.state === 'live') ?? null;
    const pending = rows.find((entry) => PENDING.has(entry.state)) ?? null;
    const held = rows
      .filter((entry) => HELD.has(entry.state) && (!liveRow || compareVersions(entry.version, liveRow.version) > 0))
      .sort((a, b) => compareVersions(b.version, a.version))
      .map((entry) => ({ version: entry.version, build: entry.build || null, commit: entry.commit || null, state: entry.state, since: lastDate(entry) }));
    let batch;
    let batchReason = null;
    if (liveRow && !liveRow.commit) {
      batch = null;
      batchReason = `${STORES[store].name} ${liveRow.version} has no recorded commit`;
    } else {
      const base = liveRow ? liveRow.commit : null;
      const key = base ?? '(root)';
      if (!batches.has(key)) {
        const resolvable = base === null || gitText(repository, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`]);
        batches.set(key, resolvable ? batchFor(repository, base, atOid, ledger.bundledPaths) : null);
      }
      batch = batches.get(key);
      if (batch === null) batchReason = `the live commit ${base} does not resolve in this clone (shallow, or rewritten history)`;
    }
    const oldest = batch && batch.commits.length ? batch.commits.at(-1).date : null;
    const since = pending ? lastDate(pending) : null;
    stores[store] = {
      name: STORES[store].name,
      live: liveRow ? { version: liveRow.version, build: liveRow.build || null, commit: liveRow.commit || null, since: lastDate(liveRow) } : null,
      inReview: pending ? { version: pending.version, state: pending.state, since, days: since ? daysBetween(since, day) : null } : null,
      held,
      batch,
      ...(batchReason ? { batchReason } : {}),
      notesBase: liveRow?.commit || null,
      batchAge: oldest ? daysBetween(oldest, day) : null,
      owed: ledger.owed.filter((entry) => entry.stores.includes(store)).map((entry) => ({ id: entry.id, check: entry.check, plan: entry.plan || null, resume: entry.resume || null })),
    };
    if (pending) holds.push({ store, version: pending.version, since, paths: ledger.holdPaths });
  }
  const answer = { ledger: true, file: RELEASES_FILE, today: day, at: atOid.slice(0, COMMIT_LENGTH), bundledPaths: ledger.bundledPaths, stores, holds };
  if (merge !== null) {
    const changed = gitText(repository, ['diff', '--name-only', `${merge}^1`, merge]);
    if (changed === null) throw new Error(`--merge ${merge} does not resolve to a commit with a first parent`);
    const files = changed.split('\n').filter(Boolean);
    answer.touched = files.filter((file) => ledger.bundledPaths.some((prefix) => underPath(file, prefix)));
    answer.touchedHold = files.filter((file) => ledger.holdPaths.some((prefix) => underPath(file, prefix)));
  }
  return answer;
}

// ── notes-check ───────────────────────────────────────────────────────────────────────────────

// The notes file a cut writes, `docs/releases/<version>.md`: `## Google Play` holding one fenced
// block of `<xx-YY>…</xx-YY>` language blocks, and `## App Store` holding one `### <name> (<code>)`
// heading and fenced block per localization. The guard reads format and references only, never
// wording: the owner's words are theirs.
export const NOTES_LIMITS = { play: 500, 'app-store': 4000 };
const NOTES_STORE = Object.fromEntries(Object.entries(STORES).map(([id, store]) => [store.name, id]));
const FENCE = /^```/;

function fencedBlocks(lines) {
  const blocks = [];
  let open = null;
  lines.forEach((line, index) => {
    if (!FENCE.test(line.trim())) { if (open) open.lines.push(line); return; }
    if (open) { blocks.push(open); open = null; } else open = { line: index, lines: [] };
  });
  return { blocks, unclosed: open };
}

// What a store would show its users verbatim and should not: Markdown markers, HTML, and the
// internal references (backlog and decision ids, commit hashes, file paths) a batch's subjects carry.
function textProblems(text, ledger) {
  const problems = [];
  if (text.includes('**')) problems.push('Markdown `**`');
  if (/^\s*#/m.test(text)) problems.push('a line starting `#` (a Markdown heading)');
  if (/\[[^\]]*\]\([^)]*\)/.test(text)) problems.push('a Markdown link `[…](…)`');
  const html = text.match(/<\/?[A-Za-z][^<>]*>/);
  if (html) problems.push(`HTML \`${html[0]}\``);
  const backlog = text.match(/\bB-\d+\b/);
  if (backlog) problems.push(`the internal id \`${backlog[0]}\``);
  const decision = text.match(/\bD-[a-z0-9][a-z0-9-]*/);
  if (decision) problems.push(`the decision id \`${decision[0]}\``);
  const hash = text.match(/\b(?=[0-9a-fA-F]*\d)(?=[0-9a-fA-F]*[a-fA-F])[0-9a-fA-F]{7,40}\b/);
  if (hash) problems.push(`the commit-like token \`${hash[0]}\``);
  const prefixes = [...ledger.bundledPaths, ...ledger.holdPaths].map((entry) => `${entry.replace(/\/+$/, '')}/`);
  for (const raw of text.split(/\s+/)) {
    const token = raw.replace(/^[("'«“[]+|[)"'»”\],;:.!?]+$/g, '');
    if (/^[\w.-]+(?:\/[\w.-]+)+\.[A-Za-z0-9]+$/.test(token) || prefixes.some((prefix) => token.startsWith(prefix))) {
      problems.push(`the path \`${token}\``);
      break;
    }
  }
  return problems;
}

// Play's one box: language blocks only, each tag one of Play's codes and closed, nothing between.
function playBlocks(content, add) {
  const blocks = [];
  let open = null;
  let start = 0;
  let last = 0;
  for (const match of content.matchAll(/<(\/?)([^<>\s/]+)>/g)) {
    const [whole, closing, name] = match;
    if (!open) {
      if (content.slice(last, match.index).trim()) add(null, 'text outside a language tag');
      if (closing) { add(name, `\`${whole}\` closes no open tag`); last = match.index + whole.length; continue; }
      open = name;
      start = match.index + whole.length;
    } else if (closing && name === open) {
      blocks.push({ locale: open, text: content.slice(start, match.index) });
      open = null;
      last = match.index + whole.length;
    }
    // Any other tag inside a block is the block's text, which the HTML guard reads.
  }
  if (open) add(open, `\`<${open}>\` is never closed`);
  else if (content.slice(last).trim()) add(null, 'text outside a language tag');
  return blocks;
}

export async function notesCheck(root, file) {
  const repository = repositoryRoot(root) ?? root;
  const fail = (reason, extra = {}) => ({ refuse: true, reason: `esq release notes-check: ${reason}`, ...extra });
  const loaded = await loadLedger(repository, 'notes-check');
  if (loaded.refused) return loaded.refused;
  const { ledger } = loaded;
  let text;
  try { text = await readFile(path.resolve(root, file), 'utf8'); }
  catch (error) { return fail(`cannot read ${file} — ${error.code ?? error.message}`); }
  const problems = [];
  const add = (store, locale, problem) => problems.push({ store, locale, problem });
  const sections = [];
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const match = line.match(/^## (.+?)\s*$/);
    if (match) sections.push({ heading: match[1], from: index + 1 });
  });
  sections.forEach((section, index) => { section.lines = lines.slice(section.from, sections[index + 1] ? sections[index + 1].from - 1 : lines.length); });
  const counts = {};
  for (const section of sections) {
    const store = NOTES_STORE[section.heading];
    if (!store) { add(null, null, `\`## ${section.heading}\` is not a store section (${Object.values(STORES).map((entry) => `## ${entry.name}`).join(', ')})`); continue; }
    if (!ledger.stores.includes(store)) { add(store, null, `${STORES[store].name} is not in **Stores:**`); continue; }
    if (counts[store]) { add(store, null, `\`## ${section.heading}\` appears twice`); continue; }
    counts[store] = {};
    const found = [];
    const take = (locale, body) => {
      const refusal = localeRefusal(store, locale);
      if (refusal) { add(store, locale, refusal); return; }
      if (found.includes(locale)) { add(store, locale, 'appears twice'); return; }
      found.push(locale);
      // Counted in Unicode code points, the block's own leading and trailing whitespace excluded:
      // an emoji is one.
      const chars = [...body.trim()].length;
      counts[store][locale] = chars;
      if (chars > NOTES_LIMITS[store]) add(store, locale, `${chars} characters — ${STORES[store].name} takes at most ${NOTES_LIMITS[store]}`);
      if (chars === 0) add(store, locale, 'is empty');
      for (const problem of textProblems(body, ledger)) add(store, locale, problem);
    };
    if (store === 'play') {
      const { blocks, unclosed } = fencedBlocks(section.lines);
      if (unclosed) add(store, null, 'a fenced block is never closed');
      if (blocks.length !== 1) { add(store, null, `${blocks.length} fenced blocks — Play takes every language in one box, one fenced block`); continue; }
      for (const block of playBlocks(blocks[0].lines.join('\n'), (locale, problem) => add(store, locale, problem))) take(block.locale, block.text);
    } else {
      let current = null;
      const localized = [];
      let inFence = false;
      for (const line of section.lines) {
        if (FENCE.test(line.trim())) {
          if (inFence) { inFence = false; continue; }
          inFence = true;
          if (!current) { add(store, null, 'a fenced block under no `### <name> (<code>)` heading'); current = { locale: null, body: [] }; }
          else if (current.fenced) add(store, current.locale, 'two fenced blocks under one heading');
          current.fenced = true;
          continue;
        }
        if (inFence) { current.body.push(line); continue; }
        const heading = line.match(/^### (.+) \(([^()]+)\)\s*$/);
        if (heading) { current = { locale: heading[2].trim(), body: [], fenced: false }; localized.push(current); }
        else if (/^### /.test(line)) add(store, null, `\`${line.trim()}\` is not \`### <name> (<code>)\``);
      }
      if (inFence) add(store, null, 'a fenced block is never closed');
      for (const entry of localized) {
        if (!entry.fenced) { add(store, entry.locale, 'has no fenced block'); continue; }
        take(entry.locale, entry.body.join('\n'));
      }
    }
    const declared = ledger.locales[store] ?? [];
    for (const code of declared) if (!found.includes(code) && !problems.some((entry) => entry.store === store && entry.locale === code)) add(store, code, store === 'play' ? `no \`<${code}>\` block — declared in **Locales:**` : 'no localization — declared in **Locales:**');
    if (declared.length) for (const code of found) if (!declared.includes(code)) add(store, code, 'not declared in **Locales:**');
  }
  if (Object.keys(counts).length === 0 && problems.length === 0) add(null, null, `no store section (${Object.values(STORES).map((entry) => `## ${entry.name}`).join(', ')})`);
  if (problems.length) {
    const named = problems.map((entry) => `${entry.store ? STORES[entry.store].name : 'the file'}${entry.locale ? ` ${entry.locale}` : ''}: ${entry.problem}`);
    return fail(`${file} — ${named.join('; ')}`, { problems });
  }
  return { ok: true, file, stores: counts };
}

// ── bump ──────────────────────────────────────────────────────────────────────────────────────

// One version serves every store of a cut (D-one-version-per-cut-across-stores): the JSON Version
// file's top-level `version` is written once, and only to a number above every store's highest. Any
// other format is the owner's to bump by hand.
export async function releaseBump(root, version) {
  const repository = repositoryRoot(root);
  if (!repository) return refusal('esq release bump: not inside a git working tree. Nothing was written.');
  const fail = (reason) => refusal(`esq release bump: ${reason}. Nothing was written.`);
  const loaded = await loadLedger(repository, 'bump');
  if (loaded.refused) return loaded.refused;
  const { ledger } = loaded;
  if (!VERSION.test(version ?? '')) return fail(`version \`${version}\` is not a dotted number`);
  if (!ledger.versionFile) return fail('the ledger has no **Version file:** — bump the version by hand');
  const file = ledger.versionFile;
  if (!/\.json$/i.test(file)) return fail(`**Version file:** ${file} is not a JSON file — bump it by hand`);
  let text;
  try { text = await readFile(path.join(repository, file), 'utf8'); }
  catch (error) { return fail(`cannot read ${file} — ${error.code ?? error.message}`); }
  let value;
  try { value = JSON.parse(text); } catch (error) { return fail(`${file} does not parse as JSON — ${error.message}`); }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail(`${file} is not a JSON object`);
  const head = resolveCommit(repository, 'HEAD');
  const recorded = ledger.stores.flatMap((store) => ledger.versions[store].filter((entry) => entry.version === version).map((entry) => ({ store, ...entry })));
  const elsewhere = recorded.find((entry) => !entry.commit || !head || !sameCommit(entry.commit, head));
  if (elsewhere) return fail(`${STORES[elsewhere.store].name} ${version} is already recorded${elsewhere.commit ? ` at ${elsewhere.commit}` : ''} — one version is one commit across stores`);
  if (recorded.length === 0) {
    const highest = ledger.stores.flatMap((store) => ledger.versions[store]).reduce((top, entry) => (top === null || compareVersions(entry.version, top.version) > 0 ? entry : top), null);
    if (highest && compareVersions(version, highest.version) <= 0) return fail(`${version} is not greater than every store's highest, ${highest.version}`);
  }
  const previous = typeof value.version === 'string' ? value.version : null;
  if (previous === version) return { bumped: false, unchanged: true, file, version };
  const indent = text.match(/^\{\r?\n([ \t]+)"/)?.[1] ?? 2;
  value.version = version;
  await atomicWrite(path.join(repository, file), `${JSON.stringify(value, null, indent)}${text.endsWith('\n') ? '\n' : ''}`);
  return { bumped: true, file, version, previous };
}

// ── owe and settle ────────────────────────────────────────────────────────────────────────────

// A rollout step owed on the next store build: `(store) <check>` for every ledger store, or
// `(store: play, app-store) <check>` for the ones named. One definition, read by `owe` and by
// `esq plan resolve-block`'s carried-line rule.
export const STORE_TAG = /^\(store(?::\s*([a-z-]+(?:\s*,\s*[a-z-]+)*))?\)\s+(\S.*)$/;

export function parseStoreTag(step) {
  const match = STORE_TAG.exec(String(step ?? '').trim());
  if (!match) return null;
  return { stores: match[1] ? match[1].split(',').map((entry) => entry.trim()) : null, check: match[2].trim() };
}

// `rollout` is the unit's rollout as `esq branch check` numbers it (`unit.rollout`, 1…N), computed by
// the caller from the plans in this checkout: after a merge, the destination's. The resume lies past
// the unit's last step, so re-entry replays nothing already run.
export async function releaseOwe(root, { plan, step, rollout }) {
  const repository = repositoryRoot(root);
  if (!repository) return refusal('esq release owe: not inside a git working tree. Nothing was written.');
  const fail = (reason) => refusal(`esq release owe: ${reason}. Nothing was written.`);
  const loaded = await loadLedger(repository, 'owe');
  if (loaded.refused) return loaded.refused;
  const { ledger } = loaded;
  if (!/^[1-9]\d*$/.test(String(step))) return fail(`step \`${step}\` is not a rollout step number (1…N)`);
  const n = Number(step);
  const entry = rollout[n - 1];
  if (!entry) return fail(`${plan}'s unit has ${rollout.length} rollout step${rollout.length === 1 ? '' : 's'}; there is no step ${n}`);
  const tag = parseStoreTag(entry.step);
  if (!tag) return fail(`rollout step ${n} is not tagged \`(store)\` or \`(store: <stores>)\` — \`${entry.step}\``);
  const stores = tag.stores ?? [...ledger.stores];
  for (const store of stores) if (!ledger.stores.includes(store)) return fail(`rollout step ${n} names store \`${store}\`, not in **Stores:** (${ledger.stores.join(', ')})`);
  const id = owedId(entry.plan ?? plan, tag.check);
  const resume = `/esq:land ${plan} --from ${rollout.length + 1}`;
  const owed = ledger.owed.find((row) => row.id === id);
  if (owed) return { owed: true, created: false, id, stores: owed.stores, step: owed.step, resume: owed.resume };
  const settled = ledger.settled.find((row) => row.id === id);
  if (settled) return { owed: false, created: false, id, settled: settled.settled, stores: settled.stores, step: settled.step };
  ledger.owed.push({ id, check: tag.check, stores, plan, step: String(n), resume });
  await writeLedger(repository, ledger);
  return { owed: true, created: true, id, stores, step: String(n), resume };
}

export async function releaseSettle(root, { id, observed, date = null }) {
  const repository = repositoryRoot(root);
  if (!repository) return refusal('esq release settle: not inside a git working tree. Nothing was written.');
  const fail = (reason) => refusal(`esq release settle: ${reason}. Nothing was written.`);
  const loaded = await loadLedger(repository, 'settle');
  if (loaded.refused) return loaded.refused;
  const { ledger } = loaded;
  if (!OWED_ID.test(id ?? '')) return fail(`\`${id}\` is not an owed id (S-<6 hex>)`);
  if (typeof observed !== 'string' || observed.trim() === '' || /[\n\r]/.test(observed)) return fail('--observed must be one line: what was seen, on which build');
  const when = date ?? today();
  if (!DATE.test(when)) return fail('--date must be YYYY-MM-DD');
  const index = ledger.owed.findIndex((row) => row.id === id);
  if (index < 0) {
    const settled = ledger.settled.find((row) => row.id === id);
    return fail(settled ? `${id} was settled on ${settled.settled}` : `no owed check ${id}`);
  }
  const [row] = ledger.owed.splice(index, 1);
  ledger.settled.push({ id: row.id, check: row.check, stores: row.stores, plan: row.plan, step: row.step, settled: when, observed: observed.trim() });
  await writeLedger(repository, ledger);
  return { settled: true, id, date: when, resume: row.resume || null };
}

// ── validate ──────────────────────────────────────────────────────────────────────────────────

// `esq validate`'s findings for the ledger: parse errors, illegal state words, more than one pending
// review per store, and an owed row whose plan file does not exist. No git call.
export async function ledgerFindings(repository, text) {
  const { ledger, errors } = parseLedger(text);
  const findings = errors.map((error) => `${RELEASES_FILE}: ${error}`);
  for (const entry of ledger.owed) {
    if (!entry.plan) continue;
    try { await stat(path.join(repository, entry.plan)); }
    catch { findings.push(`${RELEASES_FILE}: owed ${entry.id} names plan ${entry.plan}, which does not exist`); }
  }
  return findings;
}
