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
