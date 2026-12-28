#!/usr/bin/env node
// gate.mjs — the driver reads of /esq:ui's seven-item gate, written once so no run re-derives them.
//
//   node gate.mjs <file-or-url>... [--target 44|48] [--widths 390,768,1280] [--themes light,dark] [--chrome <path>]
//                 [--lift <sign-id>=<reason>]...
//
// Reads, per URL and per theme (emulated `prefers-color-scheme`): body text contrast (item 1), a visible focus
// state (2), target size at every width (3), horizontal scroll at 400 px (4), spatial motion left under
// `prefers-reduced-motion: reduce` (6), the hover / press / focus-visible matrix under a fine pointer (7a),
// non-text contrast of control boundaries and icons (7b), and accessible names (7c). Item 5 (the empty, loading
// and error states are rendered) is the caller's: pass each state as its own URL (`a.html?state=empty`).
//
// Prints one JSON object. `failures` counts the floor's defects and alone decides the exit code. `signs` names what
// makes a screen read as machine-made: reported by element, never failing the run. `--lift` moves one sign kept on
// purpose to `lifted`, with its reason and its evidence.
//
// Exit 0: no failure. Exit 1: at least one failure. Exit 2: the gate could not run (no Chrome found, a page that
// would not load, a lift it refuses) — the caller states those items unchecked, never passed.
//
// Dependency-free: Node built-ins plus the global WebSocket (Node ≥ 22), speaking the DevTools protocol to a
// headless Chrome it launches itself. A fine pointer is forced at launch (`--blink-settings`), because headless
// Chrome reports `(hover: none)` and `Emulation.setEmulatedMedia` alone does not change it (measured 2026-12-11,
// Chrome 143–151).

import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const LIST_CAP = 15
const SIGNATURE_CAP = 80
const SETTLE_MS = 300

// The tier of every finding is decided by its id, here and nowhere else.
const FAILURES = ['text', 'focus', 'targets', 'hscroll400', 'reducedMotion', 'states', 'nonText', 'names']
const SIGNS = {
  'gradient-text': 'default',
  'purple-blue-gradient': 'default',
  'side-stripe': 'default',
  'card-in-card': 'default',
  'zero-chroma-neutrals': 'default',
  'font-sizes': 'default',
  'tracked-caps': 'default',
  'emoji-icon': 'default',
  'coloured-glow': 'default',
  'identical-icon-cards': 'default',
}

function parseLift(arg = '') {
  const cut = arg.indexOf('=')
  const id = cut < 0 ? arg : arg.slice(0, cut)
  const reason = cut < 0 ? '' : arg.slice(cut + 1).trim()
  if (FAILURES.includes(id)) throw new Error(`--lift ${id}: a failure is fixed, never lifted`)
  if (!Object.hasOwn(SIGNS, id)) throw new Error(`--lift ${id}: no such sign (${Object.keys(SIGNS).join(', ')})`)
  if (!reason) throw new Error(`--lift ${id} needs a reason: --lift ${id}="<why it is kept>"`)
  return [id, reason]
}

// Findings are { id, key, element, value, url, theme, width }. A sign is one entry per element, with every width and
// theme it shows at; a finding its classifier could not decide carries `unresolved: true` and is never passed.
export function reduce(findings, lifts = {}) {
  const out = { failures: [], signs: [], lifted: [], unresolved: [] }
  const merged = new Map()
  for (const f of findings) {
    if (FAILURES.includes(f.id) && !f.unresolved) { out.failures.push(f); continue }
    const at = JSON.stringify([f.url, f.id, f.key ?? f.element, Boolean(f.unresolved)])
    let entry = merged.get(at)
    if (!entry) {
      entry = { id: f.id, kind: SIGNS[f.id], element: f.element, value: f.value, url: f.url, widths: [], themes: [] }
      merged.set(at, entry)
      if (f.unresolved) out.unresolved.push(entry)
      else if (Object.hasOwn(lifts, f.id)) out.lifted.push(Object.assign(entry, { reason: lifts[f.id] }))
      else out.signs.push(entry)
    }
    if (!entry.widths.includes(f.width)) entry.widths.push(f.width)
    if (!entry.themes.includes(f.theme)) entry.themes.push(f.theme)
  }
  return out
}

export const exitCode = (reduced) => (reduced.failures.length ? 1 : 0)

// At most LIST_CAP entries per id, so one repeated sign cannot bury the others.
function capById(entries) {
  const counts = {}
  const kept = entries.filter((e) => (counts[e.id] = (counts[e.id] || 0) + 1) <= LIST_CAP)
  for (const [id, n] of Object.entries(counts)) if (n > LIST_CAP) kept.push({ id, element: `…and ${n - LIST_CAP} more` })
  return kept
}

export function parseArgs(argv) {
  const opts = { urls: [], target: 44, widths: [390, 768, 1280], themes: ['light', 'dark'], chrome: null, lifts: {} }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--target') opts.target = Number(argv[++i])
    else if (a === '--widths') opts.widths = argv[++i].split(',').map(Number)
    else if (a === '--themes') opts.themes = argv[++i].split(',')
    else if (a === '--chrome') opts.chrome = argv[++i]
    else if (a === '--lift') { const [id, reason] = parseLift(argv[++i]); opts.lifts[id] = reason }
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`)
    else opts.urls.push(toUrl(a))
  }
  if (!opts.urls.length) throw new Error('usage: gate.mjs <file-or-url>... [--target 44|48] [--widths 390,768,1280] [--themes light,dark] [--chrome <path>] [--lift <sign-id>=<reason>]...')
  if (![44, 48].includes(opts.target)) throw new Error('--target is 44 or 48')
  if (opts.widths.some((w) => !(w > 0))) throw new Error('--widths takes positive integers')
  if (opts.themes.some((t) => !['light', 'dark'].includes(t))) throw new Error('--themes takes light and/or dark')
  return opts
}

function toUrl(arg) {
  if (/^(https?|file):\/\//.test(arg)) return arg
  const q = arg.search(/[?#]/)
  const path = q < 0 ? arg : arg.slice(0, q)
  const rest = q < 0 ? '' : arg.slice(q)
  const abs = isAbsolute(path) ? path : resolve(process.cwd(), path)
  if (!existsSync(abs)) throw new Error(`no such file: ${abs}`)
  return pathToFileURL(abs).href + rest
}

function findChrome(flag) {
  const fixed = [
    flag,
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ]
  for (const p of fixed) if (p && existsSync(p)) return p
  // Browsers a puppeteer or playwright install left in the user cache, newest first.
  const caches = [
    [join(homedir(), '.cache/puppeteer/chrome'), (v) => [join(v, 'chrome-linux64/chrome'), join(v, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'), join(v, 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')]],
    [join(homedir(), '.cache/puppeteer/chrome-headless-shell'), (v) => [join(v, 'chrome-headless-shell-linux64/chrome-headless-shell'), join(v, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'), join(v, 'chrome-headless-shell-mac-x64/chrome-headless-shell')]],
    [join(homedir(), '.cache/ms-playwright'), (v) => [join(v, 'chrome-linux/chrome'), join(v, 'chrome-mac/Chromium.app/Contents/MacOS/Chromium')]],
  ]
  for (const [dir, bins] of caches) {
    if (!existsSync(dir)) continue
    const versions = readdirSync(dir).sort().reverse()
    for (const v of versions) for (const b of bins(join(dir, v))) if (existsSync(b)) return b
  }
  return null
}

function launch(chromePath) {
  const profile = mkdtempSync(join(tmpdir(), 'esq-gate-'))
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
    'about:blank',
  ]
  const proc = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] })
  const cleanup = () => {
    try { proc.kill('SIGKILL') } catch {}
    try { rmSync(profile, { recursive: true, force: true }) } catch {}
  }
  return new Promise((ok, fail) => {
    let buf = ''
    const timer = setTimeout(() => { cleanup(); fail(new Error('Chrome did not open its DevTools endpoint within 20 s')) }, 20000)
    proc.stderr.on('data', (d) => {
      buf += d
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/)
      if (m) { clearTimeout(timer); ok({ ws: m[1], cleanup }) }
    })
    proc.on('exit', (code) => { clearTimeout(timer); fail(new Error(`Chrome exited (${code}) before opening DevTools`)) })
  })
}

class Cdp {
  constructor(url) {
    this.url = url
    this.id = 0
    this.pending = new Map()
    this.listeners = []
  }
  open() {
    this.ws = new WebSocket(this.url)
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const { ok, fail, method } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) fail(new Error(`${method}: ${msg.error.message}`))
        else ok(msg.result)
      } else if (msg.method) {
        for (const l of [...this.listeners]) l(msg)
      }
    }
    return new Promise((ok, fail) => { this.ws.onopen = ok; this.ws.onerror = () => fail(new Error('DevTools socket failed')) })
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id
    this.ws.send(JSON.stringify({ id, method, params, sessionId }))
    return new Promise((ok, fail) => this.pending.set(id, { ok, fail, method }))
  }
  once(method, sessionId, ms = 30000) {
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => { this.listeners = this.listeners.filter((x) => x !== l); fail(new Error(`timed out waiting for ${method}`)) }, ms)
      const l = (msg) => {
        if (msg.method === method && msg.sessionId === sessionId) {
          clearTimeout(timer)
          this.listeners = this.listeners.filter((x) => x !== l)
          ok(msg.params)
        }
      }
      this.listeners.push(l)
    })
  }
  close() { try { this.ws.close() } catch {} }
}

// Everything below runs inside the page. It is serialized once per load and installed as window.__esqGate.
function pageKit() {
  const INTERACTIVE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[role=option],[tabindex]:not([tabindex="-1"])'
  const PAINTED = ['color', 'background-color', 'background-image', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-style', 'outline-style', 'outline-color', 'outline-width', 'box-shadow', 'opacity', 'transform', 'scale', 'text-decoration-line', 'text-decoration-color', 'filter']
  const SHAPES = 'svg, svg path, svg circle, svg rect, svg line, svg polyline, svg polygon, svg ellipse'

  const cv = document.createElement('canvas')
  cv.width = cv.height = 1
  const cx = cv.getContext('2d', { willReadFrequently: true })
  // Any CSS colour syntax (oklch, color-mix, display-p3) → sRGB bytes plus alpha, as the browser paints it.
  function rgba(c) {
    if (!c || c === 'none' || c === 'transparent') return [0, 0, 0, 0]
    cx.clearRect(0, 0, 1, 1)
    cx.fillStyle = '#000'
    cx.fillStyle = c
    cx.fillRect(0, 0, 1, 1)
    const d = cx.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1) }
  const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100 }

  function canvasGround() {
    const scheme = getComputedStyle(document.documentElement).colorScheme || ''
    return /dark/.test(scheme) && !/light/.test(scheme) ? [18, 18, 18, 1] : [255, 255, 255, 1]
  }
  // The colour painted behind `el`'s content: its own background and every ancestor's, composited. Null when an
  // image or gradient sits in the way, which a computed colour cannot resolve.
  function ground(el) {
    const layers = []
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (s.backgroundImage && s.backgroundImage !== 'none') return null
      const c = rgba(s.backgroundColor)
      if (c[3] > 0) layers.push(c)
      if (c[3] >= 1) break
    }
    let acc = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop() : canvasGround()
    while (layers.length) acc = over(layers.pop(), acc)
    return acc
  }
  function opacityChain(el) { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }

  const visible = (el) => {
    if (!el.checkVisibility || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  const label = (el) => {
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.getAttribute('name') || '').trim().replace(/\s+/g, ' ')
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].slice(0, 4).join('.') : ''}${name ? ` "${name.slice(0, 40)}"` : ''}`
  }
  const signature = (el) => [el.tagName, el.getAttribute('role') || '', el.getAttribute('type') || '', [...el.classList].sort().join(' ')].join('|')
  // A link inside running text: WCAG 2.5.8 exempts its size, and it owes only a hover or focus cue.
  function inlineLink(el) {
    if (el.tagName !== 'A' || getComputedStyle(el).display !== 'inline') return false
    const p = el.parentElement
    if (!p) return false
    const own = (el.textContent || '').trim().length
    return (p.textContent || '').trim().length > own + 3
  }
  const disabled = (el) => el.matches(':disabled,[aria-disabled=true]')

  function tag() {
    document.querySelectorAll('[data-esq-gate]').forEach((n) => n.removeAttribute('data-esq-gate'))
    const out = []
    let i = 0
    for (const el of document.querySelectorAll(INTERACTIVE)) {
      if (!visible(el)) continue
      el.setAttribute('data-esq-gate', String(i))
      out.push({ i, sig: signature(el), label: label(el), inline: inlineLink(el), disabled: disabled(el) })
      i++
    }
    return out
  }

  const el = (i) => document.querySelector(`[data-esq-gate="${i}"]`)
  function paint(n, pseudo) { const s = getComputedStyle(n, pseudo); return PAINTED.map((p) => s.getPropertyValue(p)).join(';') }
  // Everything a state could repaint: the element, its pseudo-elements (a stretched link's ring lives on ::after),
  // two ancestors (a row lit by :has() or :focus-within), and the icon's shapes.
  function snap(i) {
    const n = el(i)
    if (!n) return null
    const parts = [paint(n), paint(n, '::before'), paint(n, '::after')]
    if (n.parentElement) parts.push(paint(n.parentElement))
    if (n.parentElement?.parentElement) parts.push(paint(n.parentElement.parentElement))
    for (const s of [...n.querySelectorAll(SHAPES)].slice(0, 4)) { const c = getComputedStyle(s); parts.push(c.fill + ';' + c.stroke + ';' + c.color) }
    return parts.join('|')
  }

  // The rectangle a pointer can hit: a stretched link's ::after covers its positioned ancestor; a wrapped input's
  // label carries the hit area.
  function hitRect(n) {
    const after = getComputedStyle(n, '::after')
    if (after.position === 'absolute' && after.content !== 'none') {
      for (let p = n.parentElement; p; p = p.parentElement) if (getComputedStyle(p).position !== 'static') return p.getBoundingClientRect()
    }
    if (n.labels && n.labels.length) {
      const l = n.labels[0]
      if (l.contains(n)) return l.getBoundingClientRect()
    }
    return n.getBoundingClientRect()
  }
  function targets(min) {
    const fails = []
    for (const n of document.querySelectorAll('[data-esq-gate]')) {
      if (inlineLink(n)) continue
      const r = hitRect(n)
      if (r.width + 0.5 < min || r.height + 0.5 < min) fails.push(`${label(n)} ${Math.round(r.width)}×${Math.round(r.height)}`)
    }
    return fails
  }

  function hscroll() { return document.documentElement.scrollWidth - document.documentElement.clientWidth }

  function textContrast() {
    const fails = []
    const unresolved = []
    const seen = new Set()
    let checked = 0
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.nodeValue.trim()) continue
      const p = t.parentElement
      if (!p || seen.has(p)) continue
      seen.add(p)
      if (p.closest('script,style,noscript,[aria-hidden=true]') || p.closest(':disabled,[aria-disabled=true]') || !visible(p)) continue
      const s = getComputedStyle(p)
      const g = ground(p)
      const text = t.nodeValue.trim().replace(/\s+/g, ' ').slice(0, 30)
      if (!g) { unresolved.push(`text "${text}" on an image or gradient`); continue }
      const fg = rgba(s.color)
      fg[3] *= opacityChain(p)
      const r = ratio(over(fg, g), g)
      const size = parseFloat(s.fontSize)
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700)
      const floor = large ? 3 : 4.5
      checked++
      if (r < floor) fails.push(`"${text}" ${r}:1 (needs ${floor}:1, ${Math.round(size)}px)`)
    }
    return { checked, fails, unresolved }
  }

  function nonText() {
    const fails = []
    const unresolved = []
    const seen = new Set()
    for (const n of document.querySelectorAll('[data-esq-gate]')) {
      if (inlineLink(n) || disabled(n)) continue
      const sig = signature(n)
      if (seen.has(sig)) continue
      seen.add(sig)
      const behind = n.parentElement ? ground(n.parentElement) : canvasGround()
      const own = ground(n)
      if (!behind || !own) { unresolved.push(`${label(n)} sits on an image or gradient`); continue }
      const s = getComputedStyle(n)
      const o = opacityChain(n)
      const fill = rgba(s.backgroundColor)
      const fillRatio = fill[3] > 0 ? ratio(over([...fill.slice(0, 3), fill[3] * o], behind), behind) : 1
      const bw = parseFloat(s.borderTopWidth)
      if (bw > 0 && s.borderTopStyle !== 'none' && fillRatio < 3) {
        const b = rgba(s.borderTopColor)
        if (b[3] > 0) {
          const r = ratio(over([...b.slice(0, 3), b[3] * o], behind), behind)
          if (r < 3) fails.push(`${label(n)} boundary ${r}:1`)
        }
      }
      let worst = null
      for (const shape of [...n.querySelectorAll(SHAPES)].slice(0, 4)) {
        const c = getComputedStyle(shape)
        for (const paintValue of [c.stroke, c.fill]) {
          const ic = rgba(paintValue)
          if (ic[3] === 0) continue
          const r = ratio(over([...ic.slice(0, 3), ic[3] * o * Number(c.opacity || 1)], own), own)
          if (worst === null || r < worst) worst = r
        }
      }
      if (worst !== null && worst < 3) fails.push(`${label(n)} icon ${worst}:1`)
    }
    return { fails, unresolved }
  }

  function spatialMotion() {
    const SPATIAL = /^(transform|translate|scale|rotate|top|left|right|bottom|inset|width|height|margin|padding|offset)/i
    const out = []
    for (const a of document.getAnimations()) {
      if (a.playState !== 'running') continue
      const keys = (a.effect?.getKeyframes?.() || []).flatMap((k) => Object.keys(k)).filter((k) => SPATIAL.test(k))
      if (keys.length) out.push(`${a.animationName || a.transitionProperty || 'animation'} on ${a.effect?.target ? label(a.effect.target) : '?'}: ${[...new Set(keys)].join(', ')}`)
    }
    return out
  }

  // Real hover and press reach every ancestor, and real focus lights :focus-within on them; forcing a state on one
  // node does not, so the two ancestors snap() reads are marked for the caller to force as well.
  function markAncestors(i) {
    document.querySelectorAll('[data-esq-anc]').forEach((n) => n.removeAttribute('data-esq-anc'))
    let n = el(i)?.parentElement
    for (let k = 1; n && n !== document.documentElement && k <= 2; k++, n = n.parentElement) n.setAttribute('data-esq-anc', String(k))
    return document.querySelectorAll('[data-esq-anc]').length
  }

  const finePointer = () => matchMedia('(hover: hover)').matches && matchMedia('(pointer: fine)').matches

  window.__esqGate = { tag, snap, markAncestors, targets, hscroll, textContrast, nonText, spatialMotion, finePointer }
  return true
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const chrome = findChrome(opts.chrome)
  if (!chrome) throw new Error('no Chrome or Chromium found (set CHROME_PATH or pass --chrome)')
  const { ws, cleanup } = await launch(chrome)
  const cdp = new Cdp(ws)
  try {
    await cdp.open()
    const files = []
    const findings = []
    for (const url of opts.urls) {
      const themes = {}
      for (const theme of opts.themes) {
        const r = await gateOne(cdp, url, theme, opts)
        themes[theme] = r.result
        findings.push(...r.findings)
      }
      files.push({ url, themes })
    }
    const reduced = reduce(findings, opts.lifts)
    const code = exitCode(reduced)
    const out = {
      verdict: code ? 'fail' : 'pass',
      failures: reduced.failures.length,
      signs: capById(reduced.signs),
      lifted: capById(reduced.lifted),
      unresolved: capById(reduced.unresolved),
      target: opts.target,
      widths: opts.widths,
      chrome,
      notRead: 'item 5 (empty, loading and error states rendered): pass each state as its own URL',
      files,
    }
    process.stdout.write(JSON.stringify(out, null, 1) + '\n')
    return code
  } finally {
    cdp.close()
    cleanup()
  }
}

async function gateOne(cdp, url, theme, opts) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
  const s = (m, p) => cdp.send(m, p, sessionId)
  const evaluate = async (expression) => {
    const r = await s('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(`page script failed on ${url}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`)
    return r.result.value
  }
  const media = (reduce) => s('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: theme },
    { name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' },
  ] })
  const viewport = (width) => s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
  const load = async () => {
    const loaded = cdp.once('Page.loadEventFired', sessionId)
    const nav = await s('Page.navigate', { url })
    if (nav.errorText) throw new Error(`could not load ${url}: ${nav.errorText}`)
    await loaded
    await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true')
    await sleep(SETTLE_MS)
    await evaluate(`(${pageKit.toString()})()`)
  }

  try {
    await Promise.all([s('Page.enable'), s('Runtime.enable'), s('DOM.enable')])
    await s('CSS.enable')
    await media(false)
    await viewport(opts.widths[0])
    await load()

    const result = {
      finePointer: await evaluate('__esqGate.finePointer()'),
      checked: { controls: 0, textRuns: 0 },
      text: [], focus: [], targets: [], hscroll400: 0, reducedMotion: [], states: [], nonText: [], names: [], unresolved: [],
    }
    const add = (key, items, where) => { for (const it of items) if (!result[key].includes(`${it}${where}`)) result[key].push(`${it}${where}`) }
    const checkedSigs = new Set()
    const nonTextSeen = new Set()

    // Transitions would leave a forced state mid-flight; the matrix reads end states.
    const noTransition = `(() => { let st = document.getElementById('esq-gate-nt'); if (!st) { st = document.createElement('style'); st.id = 'esq-gate-nt'; st.textContent = '*,*::before,*::after{transition:none!important}'; document.head.appendChild(st) } return true })()`
    const withTransition = `(() => { document.getElementById('esq-gate-nt')?.remove(); return true })()`

    for (const width of opts.widths) {
      await viewport(width)
      await sleep(SETTLE_MS)
      const controls = await evaluate('__esqGate.tag()')
      const where = ` @${width}`
      add('targets', await evaluate(`__esqGate.targets(${opts.target})`), where)
      const tc = await evaluate('__esqGate.textContrast()')
      result.checked.textRuns = Math.max(result.checked.textRuns, tc.checked)
      add('text', tc.fails, where)
      add('unresolved', tc.unresolved, '')
      const nt = await evaluate('__esqGate.nonText()')
      for (const f of nt.fails) if (!nonTextSeen.has(f)) { nonTextSeen.add(f); result.nonText.push(f) }
      add('unresolved', nt.unresolved, '')

      await evaluate(noTransition)
      const { root } = await s('DOM.getDocument', { depth: 0 })
      for (const c of controls) {
        if (checkedSigs.has(c.sig)) continue
        if (checkedSigs.size >= SIGNATURE_CAP) { result.truncated = `state matrix stopped at ${SIGNATURE_CAP} kinds of control`; break }
        checkedSigs.add(c.sig)
        const { nodeId } = await s('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-esq-gate="${c.i}"]` })
        if (!nodeId) continue
        const ancestors = []
        const marked = await evaluate(`__esqGate.markAncestors(${c.i})`)
        for (let k = 1; k <= marked; k++) {
          const a = await s('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-esq-anc="${k}"]` })
          if (a.nodeId) ancestors.push(a.nodeId)
        }
        const read = async (forced) => {
          await s('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: forced })
          const up = forced.includes('focus') ? ['focus-within'] : forced
          for (const a of ancestors) await s('CSS.forcePseudoState', { nodeId: a, forcedPseudoClasses: up })
          return evaluate(`__esqGate.snap(${c.i})`)
        }
        const rest = await read([])
        const focus = await read(['focus', 'focus-visible'])
        const hover = await read(['hover'])
        const press = await read(['hover', 'active'])
        await read([])
        result.checked.controls++
        const name = `${c.label}${where}`
        if (focus === rest) result.focus.push(name)
        if (c.disabled) continue
        if (c.inline) {
          if (hover === rest && focus === rest) result.states.push(`${name}: inline link shows no hover or focus cue`)
          continue
        }
        if (result.finePointer && hover === rest) result.states.push(`${name}: hover paints nothing`)
        if (press === rest) result.states.push(`${name}: press paints nothing`)
        else if (press === hover) result.states.push(`${name}: press looks like hover`)
      }
      await evaluate(withTransition)

      if (width === opts.widths[0]) {
        await s('Accessibility.enable')
        const { nodes } = await s('Accessibility.getFullAXTree')
        const NEEDS_NAME = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'combobox', 'textbox', 'searchbox', 'slider', 'spinbutton', 'option'])
        for (const n of nodes) {
          if (n.ignored || !NEEDS_NAME.has(n.role?.value)) continue
          if ((n.name?.value || '').trim()) continue
          let hint = ''
          if (n.backendDOMNodeId) {
            try {
              const { node } = await s('DOM.describeNode', { backendNodeId: n.backendDOMNodeId })
              const attrs = node.attributes || []
              const cls = attrs[attrs.indexOf('class') + 1]
              hint = `${node.localName}${attrs.includes('class') && cls ? '.' + cls.trim().split(/\s+/).slice(0, 4).join('.') : ''}`
            } catch {}
          }
          result.names.push(`${n.role.value} ${hint}`.trim())
        }
      }
    }

    await viewport(400)
    await sleep(SETTLE_MS)
    result.hscroll400 = await evaluate('__esqGate.hscroll()')

    await media(true)
    await viewport(opts.widths[0])
    await load()
    await sleep(600)
    result.reducedMotion = await evaluate('__esqGate.spatialMotion()')
    await media(false)

    const findings = FAILURES.flatMap((id) => (Array.isArray(result[id]) ? result[id] : result[id] > 0 ? [`${result[id]} px`] : [])
      .map((element) => ({ id, element, url, theme })))
    result.failureCount = findings.length
    for (const k of [...FAILURES, 'unresolved']) {
      if (Array.isArray(result[k]) && result[k].length > LIST_CAP) result[k] = [...result[k].slice(0, LIST_CAP), `…and ${result[k].length - LIST_CAP} more`]
    }
    return { result, findings }
  } finally {
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {})
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().then(
    (code) => process.exit(code),
    (err) => { process.stderr.write(JSON.stringify({ error: err.message }) + '\n'); process.exit(2) },
  )
}
