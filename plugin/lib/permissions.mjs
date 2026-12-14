import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { appendFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { atomicWrite, autoSteps, extractAutoCommand } from './markdown.mjs';
import { PERMISSION_MODES, PERMISSION_MODE_FRESH_MS, PERMISSION_MODE_RECORD } from '../scripts/hook-io.mjs';

// `esq permissions check [<plan>…]` — whether an unattended walk will stop on a permission prompt.
// Deterministic structure only (CLAUDE.md rule 3): the commands the walk runs, the settings rules that
// cover them, the mode the session runs in, and the exact allow rules that would close the gap. It
// never stops anything (rule 1): an unreadable file is a finding, an unknown mode is "assumed default".
//
// Matching semantics, from code.claude.com/docs/en/permissions (checked 2026-12-13): deny, then ask,
// then allow, across every scope, the lists merged across files; `*` matches any text anywhere, and a
// trailing ` *` (or the legacy `:*`) also matches the bare command; a compound command needs every
// subcommand allowed while a deny or ask on any one applies; a bare `Bash` matches every command;
// `Edit` rules cover every file-editing tool.

// The commands esq's own walk procedure runs, derived from the walk skills' `git` code spans. A missed
// subcommand costs one prompt, never a wrong write; built-in read-only commands are not modeled, because
// an extra harmless rule beats a missed prompt.
export const PROCEDURE_GIT = Object.freeze([
  'add', 'switch', 'log', 'show', 'status', 'commit', 'write-tree', 'branch', 'rev-parse', 'ls-tree', 'grep',
  'diff', 'rm', 'restore', 'checkout', 'revert', 'mv', 'ls-files', 'merge'
]);
const AUDIT_SCRIPT = './scripts/audit.sh';
const EDIT_RULE = 'Edit(/**)';
// The rules this reading must never hand out: each is a blanket grant, not the exact list.
const BLANKET = new Set(['Bash', 'Bash(*)', 'Bash(git *)', 'Bash(git:*)']);
// `defaultMode` values that do not take effect from a project or local settings file.
const NOT_FROM_PROJECT = new Set(['auto', 'bypassPermissions']);
const GIT_BUFFER = 256 * 1024 * 1024; // L-57e1e22f77: never Node's 1 MiB default

function gitOut(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: GIT_BUFFER }).trim();
  } catch {
    return null;
  }
}

// The repository root the session's local settings file lives at — in a linked worktree, the main
// checkout's root — and this checkout's own git dir. Outside a repository, the working directory.
export function repositoryLayout(cwd) {
  const common = gitOut(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const gitDir = gitOut(cwd, ['rev-parse', '--absolute-git-dir']);
  let root = cwd;
  if (common && path.basename(common) === '.git') root = path.dirname(common);
  else if (common) root = gitOut(cwd, ['rev-parse', '--show-toplevel']) ?? cwd;
  return { root, gitDir, commonDir: common };
}

function managedFiles(env) {
  const dir = env.NODE_ENV === 'test' && env.ESQ_TEST_MANAGED_DIR
    ? env.ESQ_TEST_MANAGED_DIR
    : process.platform === 'darwin' ? '/Library/Application Support/ClaudeCode' : '/etc/claude-code';
  return { file: path.join(dir, 'managed-settings.json'), dropIn: path.join(dir, 'managed-settings.d') };
}

// One settings file: `null` when absent (silent), a finding when unreadable or not a JSON object.
async function readSettings(file, findings) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    findings.push(`could not read ${file}: ${error.code ?? error.message}`);
    return null;
  }
  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not a JSON object');
    return parsed;
  } catch (error) {
    findings.push(`could not read ${file}: ${error.message}`);
    return null;
  }
}

// Every scope, highest precedence first: managed (its drop-ins after the base file), local, project, user.
async function settingsScopes(root, env, findings) {
  const scopes = [];
  const managed = managedFiles(env);
  const base = await readSettings(managed.file, findings);
  if (base) scopes.push({ scope: 'managed', file: managed.file, settings: base });
  let dropIns = [];
  try {
    dropIns = (await readdir(managed.dropIn)).filter((name) => name.endsWith('.json')).sort();
  } catch {
    dropIns = [];
  }
  for (const name of dropIns) {
    const file = path.join(managed.dropIn, name);
    const settings = await readSettings(file, findings);
    if (settings) scopes.push({ scope: 'managed', file, settings });
  }
  const userDir = env.CLAUDE_CONFIG_DIR || path.join(env.HOME || os.homedir(), '.claude');
  for (const [scope, file] of [
    ['local', path.join(root, '.claude', 'settings.local.json')],
    ['project', path.join(root, '.claude', 'settings.json')],
    ['user', path.join(userDir, 'settings.json')]
  ]) {
    const settings = await readSettings(file, findings);
    if (settings) scopes.push({ scope, file, settings });
  }
  return scopes;
}

function ruleList(scopes, key) {
  const rules = [];
  for (const { settings } of scopes) {
    const list = settings.permissions?.[key];
    if (Array.isArray(list)) for (const rule of list) if (typeof rule === 'string') rules.push(rule.trim());
  }
  return rules;
}

// ── Rule matching ─────────────────────────────────────────────────────────────

function parseRule(rule) {
  const match = /^([A-Za-z]+)(?:\((.*)\))?$/s.exec(rule);
  return match ? { tool: match[1], content: match[2] ?? null } : null;
}

function globRegex(pattern) {
  return new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 's');
}

// Whether a `Bash(...)` rule's content matches one simple command.
export function bashContentMatches(content, command) {
  if (content === null || content === '*') return true;
  let pattern = content;
  if (pattern.endsWith(':*')) pattern = `${pattern.slice(0, -2)} *`;
  if (globRegex(pattern).test(command)) return true;
  return pattern.endsWith(' *') && globRegex(pattern.slice(0, -2)).test(command);
}

function bashMatches(rules, command) {
  return rules.some((rule) => {
    const parsed = parseRule(rule);
    return parsed?.tool === 'Bash' && bashContentMatches(parsed.content, command);
  });
}

// An `Edit` rule that reaches every file the walk may edit: bare, or a whole-tree pattern.
const WHOLE_TREE = new Set([null, '*', '**', '/**', './**', '//**']);
function editMatches(rules) {
  return rules.some((rule) => {
    const parsed = parseRule(rule);
    return parsed?.tool === 'Edit' && WHOLE_TREE.has(parsed.content);
  });
}

// A compound command split on the documented separators (`&&`, `||`, `;`, `|`, `|&`, `&`, newline),
// quotes and redirections respected, so `grep "a|b"` stays one command.
export function splitCompound(command) {
  const parts = [];
  let current = '';
  let quote = null;
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if (quote) {
      current += char;
      if (char === '\\' && quote === '"' && index + 1 < command.length) { current += command[index + 1]; index += 1; }
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '\\' && index + 1 < command.length) { current += char + command[index + 1]; index += 1; continue; }
    if (char === '"' || char === "'") { quote = char; current += char; continue; }
    const two = command.slice(index, index + 2);
    if (two === '&&' || two === '||' || two === '|&') { parts.push(current); current = ''; index += 1; continue; }
    // A redirection's `&` (`2>&1`, `>&2`, `<&3`, `&>`) is part of the command, never a separator.
    const redirect = char === '&' && (command[index - 1] === '>' || command[index - 1] === '<' || command[index + 1] === '>');
    if (char === ';' || char === '|' || (char === '&' && !redirect) || char === '\n') { parts.push(current); current = ''; continue; }
    current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

// ── The walk's commands ───────────────────────────────────────────────────────

function procedureCommands(root) {
  const commands = [{ command: 'esq', kind: 'procedure', origin: 'esq', probes: null, rule: null }];
  for (const sub of PROCEDURE_GIT) {
    // Covered only by a rule that admits the subcommand with and without arguments.
    commands.push({ command: `git ${sub}`, kind: 'procedure', origin: 'esq', probes: [`git ${sub}`, `git ${sub} --esq-any-argument`], rule: `Bash(git ${sub} *)` });
  }
  commands.push({ command: 'node', kind: 'procedure', origin: 'esq', probes: ['node', 'node --esq-any-argument'], rule: 'Bash(node *)' });
  if (existsSync(path.join(root, AUDIT_SCRIPT))) {
    commands.push({ command: AUDIT_SCRIPT, kind: 'procedure', origin: 'esq', probes: [AUDIT_SCRIPT, `${AUDIT_SCRIPT} --esq-any-argument`], rule: `Bash(${AUDIT_SCRIPT} *)` });
  }
  commands.push({ command: 'Edit', kind: 'tool', origin: 'esq', probes: null, rule: EDIT_RULE });
  return commands;
}

async function planCommands(cwd, plans, unpredictable) {
  const commands = [];
  for (const plan of plans) {
    const text = await readFile(path.resolve(cwd, plan), 'utf8');
    for (const { phase, step } of autoSteps(text)) {
      const command = extractAutoCommand(step);
      const origin = `${plan} Phase ${phase}`;
      if (command === null) { unpredictable.push({ plan, phase, step }); continue; }
      const parts = splitCompound(command);
      for (const part of parts) {
        const entry = { command: part, kind: 'auto', origin, probes: [part], rule: `Bash(${part})` };
        if (parts.length > 1) entry.whole = command;
        commands.push(entry);
      }
    }
  }
  return commands;
}

function statusOf(entry, rules, mode) {
  if (entry.kind === 'tool') {
    if (editMatches(rules.deny)) return 'denied';
    if (editMatches(rules.ask)) return 'ask-rule';
    return mode === 'acceptEdits' || editMatches(rules.allow) ? 'covered' : 'asks';
  }
  if (entry.probes === null) return 'covered'; // esq: every skill's `allowed-tools: Bash(esq *)`
  if (entry.probes.some((probe) => bashMatches(rules.deny, probe))) return 'denied';
  if (entry.probes.some((probe) => bashMatches(rules.ask, probe))) return 'ask-rule';
  return entry.probes.every((probe) => bashMatches(rules.allow, probe)) ? 'covered' : 'asks';
}

// ── The mode ──────────────────────────────────────────────────────────────────

function settingsMode(scopes) {
  for (const { scope, settings } of scopes) {
    const value = settings.permissions?.defaultMode;
    if (!PERMISSION_MODES.includes(value)) continue;
    if ((scope === 'project' || scope === 'local') && NOT_FROM_PROJECT.has(value)) continue;
    return { value, source: 'settings' };
  }
  return null;
}

// The mode the running session declared, as the PreToolUse handler recorded it just before this CLI
// ran (Shift+Tab and `--permission-mode` are invisible to settings files). Only a record younger than
// PERMISSION_MODE_FRESH_MS describes this session; anything else, unreadable included, is no record.
async function readModeRecord(gitDir, now) {
  if (!gitDir) return null;
  try {
    const record = JSON.parse(await readFile(path.join(gitDir, PERMISSION_MODE_RECORD), 'utf8'));
    const age = now - Date.parse(record?.at);
    if (!PERMISSION_MODES.includes(record?.mode) || !(age >= -5_000 && age <= PERMISSION_MODE_FRESH_MS)) return null;
    return { value: record.mode, source: 'hook' };
  } catch {
    return null;
  }
}

function resolveMode(scopes, record) {
  let mode = record ?? settingsMode(scopes) ?? { value: 'default', source: 'assumed' };
  const user = scopes.find((scope) => scope.scope === 'user');
  if (user?.settings.permissions?.denyInsteadOfPrompting === true && ['default', 'acceptEdits', 'plan'].includes(mode.value)) {
    mode = { value: 'dontAsk', source: 'settings' };
  }
  return mode;
}

function verdictOf(mode, asks) {
  if (mode === 'auto') return 'wont-stall';
  if (mode === 'bypassPermissions') return 'never-asks';
  if (mode === 'dontAsk') return 'denies';
  return asks > 0 ? 'asks' : 'nothing-asks';
}

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

function summaryOf({ verdict, mode, asks, rules, denied, askRule, unpredictable, plans }) {
  const scope = plans === 0 ? "esq's own procedure" : `esq's procedure and ${plural(plans, "plan's", "plans'")} (auto) steps`;
  const notes = [];
  if (askRule > 0) notes.push(`${plural(askRule, 'command')} held by an ask rule`);
  if (denied > 0) notes.push(`${plural(denied, 'command')} denied by a deny rule will fail`);
  if (unpredictable > 0) notes.push(`${plural(unpredictable, '(auto) step')} could not be read`);
  const tail = notes.length ? `; ${notes.join('; ')}` : '';
  const how = mode.source === 'assumed' ? `${mode.value} mode, assumed` : `${mode.value} mode`;
  if (verdict === 'wont-stall') return `auto mode: nothing will stall on a prompt (reading covers ${scope})${tail}`;
  if (verdict === 'never-asks') return `bypassPermissions mode: nothing will ask (reading covers ${scope})${tail}`;
  if (verdict === 'denies') return `dontAsk mode: ${asks > 0 ? `${plural(asks, 'step')} outside the allow rules will fail and park` : 'every step is inside the allow rules'} (reading covers ${scope})${tail}`;
  if (verdict === 'nothing-asks') return `nothing will ask for permission in ${how} (reading covers ${scope})${tail}`;
  return `${plural(asks, 'command')} will ask for permission in ${how}${rules > 0 ? `; ${plural(rules, 'allow rule')} would let the walk run alone` : ''} (reading covers ${scope})${tail}`;
}

// The whole reading. Reads only: nothing anywhere is written.
export async function permissionsCheck(cwd, plans = [], { env = process.env, now = Date.now() } = {}) {
  for (const plan of plans) {
    if (!existsSync(path.resolve(cwd, plan))) throw new Error(`plan not found: ${plan}`);
  }
  const layout = repositoryLayout(cwd);
  const findings = [];
  const scopes = await settingsScopes(layout.root, env, findings);
  const rules = { deny: ruleList(scopes, 'deny'), ask: ruleList(scopes, 'ask'), allow: ruleList(scopes, 'allow') };
  const mode = resolveMode(scopes, await readModeRecord(layout.gitDir, now));
  const unpredictable = [];
  const entries = [...procedureCommands(layout.root), ...(await planCommands(cwd, plans, unpredictable))];
  const commands = [];
  const seen = new Set();
  const block = [];
  for (const entry of entries) {
    const status = statusOf(entry, rules, mode.value);
    const row = { command: entry.command, kind: entry.kind, origin: entry.origin, status };
    if (entry.whole) row.whole = entry.whole;
    commands.push(row);
    // A rule the block already implies is not listed twice: `Bash(node *)` covers `node --test x`.
    const implied = entry.kind === 'auto' && entry.probes.every((probe) => bashMatches(block, probe));
    if (status === 'asks' && entry.rule && !implied && !BLANKET.has(entry.rule) && !seen.has(entry.rule)) {
      seen.add(entry.rule);
      block.push(entry.rule);
    }
  }
  const asks = commands.filter((row) => row.status === 'asks' || row.status === 'ask-rule').length;
  const verdict = verdictOf(mode.value, asks);
  const summary = summaryOf({
    verdict, mode, asks, rules: block.length,
    denied: commands.filter((row) => row.status === 'denied').length,
    askRule: commands.filter((row) => row.status === 'ask-rule').length,
    unpredictable: unpredictable.length, plans: plans.length
  });
  const localPath = path.join(layout.root, '.claude', 'settings.local.json');
  return {
    mode, verdict, summary, commands, asks, rules: block, unpredictable, findings,
    localFile: { path: localPath, present: existsSync(localPath) }
  };
}

// ── The write ─────────────────────────────────────────────────────────────────

const LOCAL_RELATIVE = '.claude/settings.local.json';
const EXCLUDE_LINE = `/${LOCAL_RELATIVE}`;

// `esq permissions allow [<plan>…]` — the owner's pick: merge exactly the reading's `rules` into
// `permissions.allow` of the local settings file. The rules come from this recomputation, never from
// model-supplied text; every other key and entry is kept. A malformed or git-tracked local file is
// refused with nothing written: a tracked one would dirty the tree every clean-tree check reads, and
// waits for the trust step. An untracked, unignored file gets its `info/exclude` line, as Claude Code
// does when it writes the file itself. Nothing to add writes nothing.
export async function permissionsAllow(cwd, plans = [], options = {}) {
  const reading = await permissionsCheck(cwd, plans, options);
  const layout = repositoryLayout(cwd);
  const file = reading.localFile.path;
  const answer = (fields) => ({ added: [], kept: 0, file, excluded: false, findings: [], ...fields });
  let settings = {};
  if (existsSync(file)) {
    const findings = [];
    const parsed = await readSettings(file, findings);
    if (parsed === null) return answer({ findings: findings.length ? findings : [`could not read ${file}`] });
    settings = parsed;
  }
  const permissions = settings.permissions ?? {};
  if (permissions === null || typeof permissions !== 'object' || Array.isArray(permissions)) {
    return answer({ findings: [`refused ${file}: "permissions" is not a JSON object`] });
  }
  const allow = permissions.allow ?? [];
  if (!Array.isArray(allow)) return answer({ findings: [`refused ${file}: "permissions.allow" is not a list`] });
  if (layout.commonDir && gitOut(layout.root, ['ls-files', '--', LOCAL_RELATIVE])) {
    return answer({ kept: allow.length, findings: [`refused ${file}: it is tracked by git, so writing it would dirty the tree and its rules wait for the trust step; untrack it (git rm --cached ${LOCAL_RELATIVE}) or add the rules yourself`] });
  }
  const present = new Set(allow.filter((rule) => typeof rule === 'string').map((rule) => rule.trim()));
  const added = reading.rules.filter((rule) => !present.has(rule));
  if (added.length === 0) return answer({ kept: allow.length });
  settings.permissions = { ...permissions, allow: [...allow, ...added] };
  const content = `${JSON.stringify(settings, null, 2)}\n`;
  if (existsSync(file)) await atomicWrite(file, content);
  else {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content, 'utf8');
  }
  let excluded = false;
  if (layout.commonDir && gitOut(layout.root, ['check-ignore', '--', LOCAL_RELATIVE]) === null) {
    const exclude = path.join(layout.commonDir, 'info', 'exclude');
    let text = '';
    try { text = await readFile(exclude, 'utf8'); } catch { text = ''; }
    if (!text.split('\n').some((line) => line.trim() === EXCLUDE_LINE)) {
      await mkdir(path.dirname(exclude), { recursive: true });
      await appendFile(exclude, `${text === '' || text.endsWith('\n') ? '' : '\n'}${EXCLUDE_LINE}\n`, 'utf8');
      excluded = true;
    }
  }
  return answer({ added, kept: allow.length, excluded });
}
