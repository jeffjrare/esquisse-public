import { execFileSync } from 'node:child_process';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PERMISSION_MODES, PERMISSION_MODE_RECORD, isMain, readHookInput } from './hook-io.mjs';

// PreToolUse, `if`-gated to `esq permissions` calls: hands `esq permissions check` the mode the running
// session is in. Shift+Tab and `--permission-mode` never reach a settings file; the hook input's
// `permission_mode` (code.claude.com/docs/en/hooks, checked 2026-12-13) is the only deterministic source.
//
// The record holds the mode and a timestamp only: no session id, no command text, no path. The handler
// never blocks the call it precedes, prints nothing, and exits 0 on any error.

// `esq permissions …`, or the explicit-path fallback `"$CLAUDE_PLUGIN_ROOT/bin/esq" permissions …`.
const ESQ_PERMISSIONS = /\besq["']?\s+permissions\b/;

export function recordPermissionMode(input, environment = {}) {
  if (input?.tool_name !== undefined && input.tool_name !== 'Bash') return null;
  const command = input?.tool_input?.command;
  if (typeof command !== 'string' || !ESQ_PERMISSIONS.test(command)) return null;
  const mode = input.permission_mode;
  if (!PERMISSION_MODES.includes(mode)) return null;
  return { mode, at: new Date(environment.now ?? Date.now()).toISOString() };
}

async function writeRecord(cwd, record) {
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const file = path.join(gitDir, PERMISSION_MODE_RECORD);
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(record)}\n`, 'utf8');
  await rename(temporary, file);
}

if (isMain(import.meta.url)) {
  try {
    const input = await readHookInput();
    const record = recordPermissionMode(input);
    if (record) await writeRecord(typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd(), record);
  } catch {
    // Never a block, never a word: without a record the reading falls back to settings.
  }
  process.exitCode = 0;
}
