#!/usr/bin/env node
// A screen behind sign-in, read by gate.mjs and pair.mjs: with a session the gate names the defect /orders carries from
// 768 px up, without one it says it landed on /login, and the pair's built side is /orders. The page shows its heading
// only when it also finds its localStorage entry. Prints one JSON verdict; exits 1 when one of the three is not so.

import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const SCRIPTS = '../../../plugin/skills/ui/references';
const cookie = randomUUID();
const token = randomUUID();

const page = (body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orders</title>
<style>
body { margin: 0; padding: 24px; background: #f6f4ee; color: #26231b; font: 16px/1.5 Georgia, serif; }
button { min-height: 48px; padding: 0 24px; border: 1px solid #857c68; border-radius: 8px; background: #f6f4ee; color: inherit; font: inherit; }
button:hover { background: #ece7da; }
button:active { background: #ddd6c4; }
button:focus-visible { outline: 3px solid #1f5f4a; }
@media (min-width: 768px) { button { border-color: #d8d2c2; } }
</style>
</head>
<body>${body}</body>
</html>`;

const server = createServer((req, res) => {
  const signedIn = (req.headers.cookie || '').split('; ').includes(`sid=${cookie}`);
  if (req.url === '/orders' && !signedIn) return res.writeHead(302, { location: '/login' }).end();
  res.writeHead(200, { 'content-type': 'text/html' });
  if (req.url !== '/orders') return res.end(page('<h1>Sign in</h1>'));
  res.end(page(`<h1>Sign in</h1><button type="button">Add an order</button>
<script>if (localStorage.getItem('token') === '${token}') document.querySelector('h1').textContent = 'Today’s orders'</script>`));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;

const dir = mkdtempSync(join(tmpdir(), 'esq-signed-in-'));
const session = join(dir, 'session.json');
writeFileSync(session, JSON.stringify({
  cookies: [{ name: 'sid', value: cookie, domain: '127.0.0.1', path: '/', expires: -1, httpOnly: true, secure: false, sameSite: 'Lax' }],
  origins: [{ origin, localStorage: [{ name: 'token', value: token }] }],
}), { mode: 0o600 });

let printed = '';
const run = (script, args) => new Promise((ok) => {
  execFile(process.execPath, [at(`${SCRIPTS}/${script}`), ...args], { maxBuffer: 1 << 26 }, (err, stdout, stderr) => {
    printed += stdout + stderr;
    try { ok(JSON.parse(stdout)) } catch { ok({ error: stderr || String(err) }) }
  });
});

const checks = {};
try {
  const gate = (...more) => run('gate.mjs', [`${origin}/orders`, '--widths', '390,768', '--themes', 'light', ...more]);
  const signedIn = await gate('--session', session);
  const read = signedIn.files?.[0].themes.light;
  checks.withSession = read?.heading === 'Today’s orders' && signedIn.unresolved.length === 0
    && signedIn.failures === 1 && /boundary .* @768$/.test(read.nonText[0]);
  const signedOut = await gate();
  checks.withoutSession = Boolean(signedOut.unresolved?.some((u) => u.element === '/orders' && u.value === 'landed on /login'));
  const pair = await run('pair.mjs', [`${at('direction.html')}#orders`, `${origin}/orders`, '--out', join(dir, 'pair.png'), '--themes', 'light', '--session', session]);
  checks.pair = pair.landed?.built === `${origin}/orders` && pair.headings.built === 'Today’s orders' && pair.unresolved.length === 0;
  checks.noSecretPrinted = !printed.includes(cookie) && !printed.includes(token);
  const pass = Object.values(checks).every(Boolean);
  const evidence = { gate: signedIn.error ?? { heading: read.heading, nonText: read.nonText, failures: signedIn.failures }, signedOut: signedOut.error ?? signedOut.unresolved, pair: pair.error ?? { landed: pair.landed.built, headings: pair.headings } };
  process.stdout.write(JSON.stringify({ verdict: pass ? 'pass' : 'fail', checks, ...evidence }, null, 1) + '\n');
  process.exitCode = pass ? 0 : 1;
} finally {
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
