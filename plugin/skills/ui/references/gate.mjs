#!/usr/bin/env node
// gate.mjs — the driver reads of /esq:ui's seven-item gate, written once so no run re-derives them.
//
//   node gate.mjs <file-or-url>... [--target 44|48] [--widths 320,390,768,1280,1920] [--themes light,dark] [--chrome <path>]
//                 [--session <file>] [--lift <sign-id>=<reason>]...
//
// Reads, per URL and per theme (emulated `prefers-color-scheme`): body text contrast (item 1), a visible focus
// state (2), target size at every width (3), the layout (4: horizontal scroll at 400 px and at every width, images
// that did not load, text painted under another element), spatial motion left under `prefers-reduced-motion: reduce` (6), the hover / press / focus-visible matrix under a fine pointer (7a),
// non-text contrast of control boundaries and icons (7b), and accessible names (7c); then, at every width, the
// signs (`SIGNS` below): the ten of esq:visual-craft § The generic defaults a script can settle, a label on two lines,
// text hidden at rest, and text its own box cuts or lets out, plus the headline and primary action below the fold at
// 1280 × 800. Item 5 (the first-use, empty, loading and error states are rendered) is the caller's: pass each state as
// its own URL (`a.html?state=empty`).
//
// Prints one JSON object. `failures` counts the floor's defects and alone decides the exit code. `signs` names what
// makes a screen read as machine-made or buries its content: reported by element, never failing the run. `--lift` moves one sign kept on
// purpose to `lifted`, with its reason and its evidence.
//
// `--session` opens the pages signed in: Playwright's storage-state shape (`cookies`, `origins[].localStorage`;
// playwright.dev/docs/auth). Its values are credentials and are never printed. Every page's `heading` is printed, and
// an address that settled on another path is `unresolved`: what was read is then that other page.
//
// Exit 0: no failure. Exit 1: at least one failure. Exit 2: the gate could not run (no Chrome found, a page that
// would not load, a lift or a session file it refuses) — the caller states those items unchecked, never passed.
//
// Dependency-free: Node built-ins plus the global WebSocket (Node ≥ 22), speaking the DevTools protocol to a
// headless Chrome it launches itself. A fine pointer is forced at launch (`--blink-settings`), because headless
// Chrome reports `(hover: none)` and `Emulation.setEmulatedMedia` alone does not change it (measured 2026-12-11,
// Chrome 143–151).

import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const LIST_CAP = 15
const SIGNATURE_CAP = 80
const SETTLE_MS = 300

// The tier of every finding is decided by its id, here and nowhere else.
const FAILURES = ['text', 'focus', 'targets', 'hscroll400', 'hscroll', 'broken-image', 'covered-text', 'reducedMotion', 'states', 'nonText', 'names']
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
  'below-fold': 'layout',
  'wrapped-label': 'layout',
  'hidden-at-rest': 'layout',
  'cut-text': 'layout',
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

// --- The signs. The page returns measurements (`marks` below); everything that judges them is here, provable without a
// browser. Thresholds: esq:visual-craft where it states one (font sizes, chroma of exactly zero), else hallmark's
// gates 2a, 3, 4, 22, 29 and 67 (github.com/Nutlope/hallmark, checked 2026-12-28), else this file's own.
const MAX_FONT_SIZES = 6
const CAPS_MAX_PX = 15
const CAPS_TRACKING_EM = 0.03
export const COLOURED = 0.05 // oklch chroma below which a paint reads as a neutral
const FAINT = 0.2 // alpha below which a stop or a stripe is a tint, not a colour
const GLOW_ALPHA = 0.1
const GLOW_BLUR_PX = 6
const BLUE = [225, 285] // oklch hues: sky and indigo sit inside it
const PURPLE = [285, 330] // violet to fuchsia
const HUE_APART = 15 // two stops closer than this are one hue
const STRIPE_PX = 2
const CARD_MIN = { w: 120, h: 64 } // smaller is a chip, a field or a button
const CARD_ROW = 3

export function oklch([r, g, b]) {
  const [R, G, B] = [r, g, b].map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  return { l: lightness, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 }
}
export const hex = (c) => '#' + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')
const coloured = (c, alpha) => c[3] >= alpha && oklch(c).c >= COLOURED

const EMOJI = '(?:(?![©®™])\\p{Extended_Pictographic}[\\uFE0F\\p{Emoji_Modifier}]*(?:\\u200D\\p{Extended_Pictographic}[\\uFE0F\\p{Emoji_Modifier}]*)*)'
const EMOJI_ONLY = new RegExp(`^(?:${EMOJI}\\s*)+$`, 'u')
const EMOJI_FIRST = new RegExp(`^${EMOJI}`, 'u')

function purpleToBlue(stops) {
  const hues = stops.filter((c) => coloured(c, FAINT)).map((c) => ({ c, h: oklch(c).h }))
  const within = (h, [from, to]) => h >= from && h < to
  for (const p of hues) for (const b of hues) {
    if (within(p.h, PURPLE) && within(b.h, BLUE) && p.h - b.h >= HUE_APART) return `${hex(p.c)} with ${hex(b.c)}`
  }
  return null
}

function stripe(m) {
  if (!(m.radius > 0) || m.h < 24) return null
  const { top, right, bottom, left } = m.border
  const sides = [['left', left, right], ['right', right, left]]
    .filter(([, own, other]) => Math.max(other.w, top.w, bottom.w) <= 1 && own.w >= STRIPE_PX)
    .map(([side, own]) => ({ side, ...own }))
  if (m.rail && m.rail.w >= STRIPE_PX) sides.push(m.rail)
  return sides.find((x) => coloured(x.c, FAINT)) || null
}

function isCard(m) {
  if (!m.boxable || !m.hasText || m.w < CARD_MIN.w || m.h < CARD_MIN.h) return false
  const framed = Object.values(m.border).every((b) => b.w > 0 && b.c[3] > 0)
  const raised = m.shadows.some((x) => !x.inset && x.c[3] > 0)
  const filled = m.radius > 0 && m.fill !== null
  return framed || raised || filled
}

// One width of one page: the measurements in, the signs out.
export function classifySigns(marks) {
  const out = []
  const sign = (id, m, value) => out.push({ id, key: m.key, element: m.label, value })

  const cards = new Map(marks.filter(isCard).map((m) => [m.key, m]))
  const sizes = new Map()
  const greys = new Map()
  let greyest = null
  const rows = new Map()

  for (const m of marks) {
    if (m.clipsText) sign('gradient-text', m, `text painted by a gradient (${m.gradients.flat().map(hex).join(', ')})`)
    for (const stops of m.gradients) {
      const pair = purpleToBlue(stops)
      if (pair) { sign('purple-blue-gradient', m, pair); break }
    }
    const bar = stripe(m)
    if (bar) sign('side-stripe', m, `${bar.w}px ${hex(bar.c)} on the ${bar.side}, radius ${m.radius}px`)

    if (cards.has(m.key)) {
      for (let k = m.key; k.includes('/');) {
        k = k.slice(0, k.lastIndexOf('/'))
        if (cards.has(k)) { sign('card-in-card', m, `inside ${cards.get(k).label}`); break }
      }
    }

    const glow = m.shadows.find((x) => !x.inset && x.x === 0 && x.y === 0 && x.blur >= GLOW_BLUR_PX && coloured(x.c, GLOW_ALPHA))
    if (glow) sign('coloured-glow', m, `0 0 ${glow.blur}px ${hex(glow.c)}`)

    const paints = [m.text ? m.ink : null, m.background, ...Object.values(m.border).map((b) => (b.w > 0 ? b.c : null))]
    for (const c of paints) {
      // Pure black and pure white have no room for a tint, so only a grey between them is a choice left unmade.
      if (!c || c[3] < 0.5 || c[0] !== c[1] || c[1] !== c[2] || c[0] === 0 || c[0] === 255) continue
      greys.set(hex(c), (greys.get(hex(c)) || 0) + 1)
      if (!greyest || m.w * m.h > greyest.w * greyest.h) greyest = m
    }

    if (m.text) {
      const px = Math.round(m.size * 2) / 2
      const at = sizes.get(px) || { n: 0, m }
      at.n++
      sizes.set(px, at)

      const caps = m.uppercase || (/\p{L}{2}/u.test(m.text) && m.text === m.text.toUpperCase() && m.text !== m.text.toLowerCase())
      if (caps && m.size <= CAPS_MAX_PX && m.tracking > CAPS_TRACKING_EM) sign('tracked-caps', m, `${m.size}px, tracked ${m.tracking.toFixed(2)}em`)

      if (EMOJI_ONLY.test(m.text) ? !m.midSentence : m.labels && EMOJI_FIRST.test(m.text)) sign('emoji-icon', m, m.text.slice(0, 20))
    }

    if (m.iconCard) {
      const at = JSON.stringify([m.key.slice(0, m.key.lastIndexOf('/')), m.iconCard.shape])
      rows.set(at, [...(rows.get(at) || []), m])
    }
  }

  if (greyest) sign('zero-chroma-neutrals', { key: 'page', label: greyest.label }, `untinted greys: ${[...greys].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, n]) => `${c} ×${n}`).join(', ')}`)
  if (sizes.size > MAX_FONT_SIZES) {
    const rarest = [...sizes.values()].sort((a, b) => a.n - b.n)[0].m
    sign('font-sizes', { key: 'page', label: rarest.label }, `${sizes.size} sizes: ${[...sizes.keys()].sort((a, b) => a - b).join(', ')}px; the least used is on this element`)
  }
  for (const row of rows.values()) {
    const same = row.filter((m) => Math.abs(m.w - row[0].w) <= 2)
    if (same.length >= CARD_ROW) sign('identical-icon-cards', { key: same[0].key, label: same[0].iconCard.parent }, `${same.length} alike, the first ${same[0].label}`)
  }
  return out
}

// --- The layout. Same split: `images` and `covers` below measure, this judges.
const OPAQUE = 0.99
const FOLD = { width: 1280, height: 800 }

// Can no scroll bring the line out from under a fixed or sticky cover? Only when the cover already holds it at scroll
// zero and leaves less than the line's own height above itself. At the other end of the scroll the same holds below the
// cover, but a bottom bar may be a notice the visitor dismisses, so that one is unresolved, never a failure. Any other
// pinned cover is one the reader scrolls past.
const neverCleared = (c) => c.atZero && c.gapAbove < c.lineHeight
const heldAtEnd = (c) => c.atEnd && c.gapBelow < c.lineHeight

// Where a line of text leaves the boxes around it, nearest box first: past the edge of one that clips it, or past the
// nearest edge painted to hold it. An ellipsis and a line clamp are cuts somebody chose, and what they leave is still
// held against the boxes further out. So is what a scrolling box shows: its own scroll reaches the rest, but never what
// a box around it cuts.
const CUT_PX = 1
const AXES = [['x', 'left', 'right'], ['y', 'top', 'bottom']]
function leaves({ at, boxes }) {
  const line = { ...at }
  const held = {}
  for (const b of boxes) {
    if (b.moving || b.shut) return null
    for (const [axis, start, end] of AXES) {
      if (b.clip[axis] === 'scroll') {
        if (line[end] <= b.inner[start] || line[start] >= b.inner[end]) return null
        line[start] = Math.max(line[start], b.inner[start])
        line[end] = Math.min(line[end], b.inner[end])
        continue
      }
      const past = (side, edge) => (side === start ? edge[side] - line[side] : line[side] - edge[side])
      if (b.clip[axis]) {
        if (line[end] <= b.inner[start] || line[start] >= b.inner[end]) return b.chosen[axis] ? null : { box: b, unread: true }
        const side = past(start, b.inner) > past(end, b.inner) ? start : end
        if (past(side, b.inner) > CUT_PX && !b.chosen[axis]) return { box: b, side, px: past(side, b.inner), cut: true }
        line[start] = Math.max(line[start], b.inner[start])
        line[end] = Math.min(line[end], b.inner[end])
      }
      for (const side of [start, end]) {
        if (held[side] || !b.paints[side]) continue
        held[side] = true
        if (past(side, b.outer) > CUT_PX) return { box: b, side, px: past(side, b.outer) }
      }
    }
    if (b.outOfFlow) return null
  }
  return null
}

export function classifyLayout({ images = [], covers = [], controls = [], hidden = [], lines = [] }) {
  const out = []
  for (const l of lines) {
    const found = leaves(l)
    if (!found) continue
    const { box, side, px, cut, unread } = found
    if (unread) out.push({ id: 'cut-text', key: box.key, element: box.label, value: 'text wholly outside this box was not read', unresolved: true })
    else out.push({ id: 'cut-text', key: l.key, element: l.label, value: `${cut ? 'cut' : 'runs out'} by ${Math.round(px)} px at the ${side} of ${box.label}` })
  }
  for (const c of controls) {
    if (c.lines < 2 || c.blockChild || (c.link && !c.filled)) continue
    out.push({ id: 'wrapped-label', key: c.key, element: c.label, value: `label on ${c.lines} lines` })
  }
  for (const m of hidden) {
    if (m.animated || m.outOfFlow || m.inert || m.collapsed) continue
    out.push({ id: 'hidden-at-rest', key: m.key, element: m.label, value: `${m.by} once the page has settled` })
  }
  for (const m of images) {
    if (m.state === 'broken') out.push({ id: 'broken-image', key: m.key, element: m.label, value: m.src ? `did not load: ${m.src}` : 'has no source' })
    if (m.state === 'pending') out.push({ id: 'broken-image', key: m.key, element: m.label, value: `still loading when read: ${m.src}`, unresolved: true })
  }
  const byText = new Map()
  for (const c of covers) {
    const atEnd = c.pinned && !neverCleared(c)
    if (c.overlay || (atEnd && !heldAtEnd(c))) continue
    const unsure = c.image || c.clipped || c.alpha < OPAQUE
    const unresolved = c.unread || unsure || atEnd
    const was = byText.get(c.key)
    if (was && (!was.unresolved || unresolved)) continue
    const value = c.unread ? c.unread : unsure ? `may be hidden by ${c.cover} (translucent, clipped or an image)` : `under ${c.cover}${atEnd ? ' at the end of the scroll' : ''}`
    byText.set(c.key, { id: 'covered-text', key: c.key, element: c.label, value, ...(unresolved && { unresolved: true }) })
  }
  return [...out, ...byText.values()]
}

// The first headline and the first filled action outside the page's own header and navigation, at FOLD and scroll zero.
export function classifyFold({ headline, controls = [] }) {
  // A skip link waits off the page until it is focused.
  const onPage = (m) => m.box.right > 0 && m.box.bottom > 0
  const action = controls.find((c) => c.filled && !c.inChrome && onPage(c))
  return [[headline, 'headline'], [action, 'primary action']]
    .filter(([m]) => m && onPage(m) && (m.box.bottom > FOLD.height + 1 || m.box.right > FOLD.width + 1 || m.box.top < -1 || m.box.left < -1))
    .map(([m, what]) => ({ id: 'below-fold', key: m.key, element: m.label, value: `${what} spans ${m.box.top} to ${m.box.bottom} px of a ${FOLD.height} px screen` }))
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
  const opts = { urls: [], target: 44, widths: [320, 390, 768, 1280, 1920], themes: ['light', 'dark'], chrome: null, session: null, lifts: {} }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--target') opts.target = Number(argv[++i])
    else if (a === '--widths') opts.widths = argv[++i].split(',').map(Number)
    else if (a === '--themes') opts.themes = argv[++i].split(',')
    else if (a === '--chrome') opts.chrome = argv[++i]
    else if (a === '--session') opts.session = readSession(argv[++i])
    else if (a === '--lift') { const [id, reason] = parseLift(argv[++i]); opts.lifts[id] = reason }
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`)
    else opts.urls.push(toUrl(a))
  }
  if (!opts.urls.length) throw new Error('usage: gate.mjs <file-or-url>... [--target 44|48] [--widths 320,390,768,1280,1920] [--themes light,dark] [--chrome <path>] [--session <file>] [--lift <sign-id>=<reason>]...')
  if (![44, 48].includes(opts.target)) throw new Error('--target is 44 or 48')
  if (opts.widths.some((w) => !(w > 0))) throw new Error('--widths takes positive integers')
  if (opts.themes.some((t) => !['light', 'dark'].includes(t))) throw new Error('--themes takes light and/or dark')
  return opts
}

export function toUrl(arg) {
  if (/^(https?|file):\/\//.test(arg)) return arg
  const q = arg.search(/[?#]/)
  const path = q < 0 ? arg : arg.slice(0, q)
  const rest = q < 0 ? '' : arg.slice(q)
  const abs = isAbsolute(path) ? path : resolve(process.cwd(), path)
  if (!existsSync(abs)) throw new Error(`no such file: ${abs}`)
  return pathToFileURL(abs).href + rest
}

// A storage-state file → the cookies as DevTools takes them, and the localStorage entries per origin. A refusal names
// the field, never what it holds: the parser's own message would quote the file.
export function readSession(file) {
  const refuse = (why) => { throw new Error(`--session: ${why}`) }
  let raw
  try { raw = readFileSync(file, 'utf8') } catch (err) { refuse(`the file cannot be read (${err.code})`) }
  let state
  try { state = JSON.parse(raw) } catch { refuse('the file is not JSON') }
  if (!state?.cookies && !state?.origins) refuse('the file has neither `cookies` nor `origins`')
  const list = (value, field) => (value === undefined ? [] : Array.isArray(value) ? value : refuse(`${field} is not a list`))
  const need = (ok, field, what) => { if (!ok) refuse(`${field} is not ${what}`) }
  const text = (value, field) => need(typeof value === 'string', field, 'a string')

  const cookies = list(state.cookies, 'cookies').map((c, i) => {
    const at = `cookies[${i}]`
    text(c?.name, `${at}.name`)
    text(c.value, `${at}.value`)
    need(typeof c.domain === 'string' && /^(\.?[^\s/:?#@\\]+|\[[0-9a-f:]+\])$/i.test(c.domain), `${at}.domain`, 'a host name')
    const path = c.path ?? '/'
    need(typeof path === 'string' && path.startsWith('/'), `${at}.path`, 'a path')
    need(c.expires === undefined || typeof c.expires === 'number', `${at}.expires`, 'a number')
    need(c.sameSite === undefined || ['Strict', 'Lax', 'None'].includes(c.sameSite), `${at}.sameSite`, 'Strict, Lax or None')
    return {
      name: c.name, value: c.value, path, secure: c.secure === true, httpOnly: c.httpOnly === true,
      // Without a leading dot the cookie is its host's alone; DevTools would widen a `domain` to the subdomains.
      ...(c.domain.startsWith('.') ? { domain: c.domain } : { url: `${c.secure === true ? 'https' : 'http'}://${c.domain}${path}` }),
      ...(c.expires > 0 && { expires: c.expires }),
      ...(c.sameSite && { sameSite: c.sameSite }),
      // A Secure cookie is also sent to http://localhost, whatever scheme it is set from here.
      sourceScheme: 'Unset', sourcePort: -1,
    }
  })
  const storage = list(state.origins, 'origins').map((o, i) => {
    const at = `origins[${i}]`
    need(typeof o?.origin === 'string' && /^https?:/.test(o.origin) && URL.canParse(o.origin), `${at}.origin`, 'an http(s) origin')
    const entries = list(o.localStorage, `${at}.localStorage`).map((e, j) => {
      text(e?.name, `${at}.localStorage[${j}].name`)
      text(e.value, `${at}.localStorage[${j}].value`)
      return [e.name, e.value]
    })
    return { origin: new URL(o.origin).origin, entries }
  })
  return { cookies, storage }
}

// Which screen an address names: its path, and the route a hash router keeps after `#/`.
function routeOf(address) {
  const { pathname, hash } = new URL(address)
  const route = /^#!?\//.test(hash) ? hash.split('?')[0].replace(/\/+$/, '') : ''
  return (pathname.replace(/\/+$/, '') || '/') + (/^#!?$/.test(route) ? '' : route)
}

// Null when the page is the one asked for, else the two addresses, with their origins only when those differ.
export function strayed(asked, landed) {
  const from = routeOf(asked)
  const to = routeOf(landed)
  const [a, b] = [new URL(asked), new URL(landed)]
  if (a.protocol !== b.protocol || a.host !== b.host) return { asked: `${a.protocol}//${a.host}${from}`, landed: `${b.protocol}//${b.host}${to}` }
  return from === to ? null : { asked: from, landed: to }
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
  // `close` and not `exit`: Chrome's child processes hold the same stderr and still write to the profile until they end.
  const gone = new Promise((ok) => { proc.once('close', ok); proc.once('error', ok) })
  const cleanup = async () => {
    proc.kill('SIGKILL')
    await Promise.race([gone, sleep(5000)])
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) } catch {}
  }
  return new Promise((ok, reject) => {
    let buf = ''
    const fail = (err) => { clearTimeout(timer); cleanup().then(() => reject(err)) }
    const timer = setTimeout(() => fail(new Error('Chrome did not open its DevTools endpoint within 20 s')), 20000)
    proc.stderr.on('data', (d) => {
      buf += d
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/)
      if (m) { clearTimeout(timer); ok({ ws: m[1], cleanup }) }
    })
    proc.on('error', (err) => fail(new Error(`Chrome could not start: ${err.message}`)))
    proc.on('exit', (code) => fail(new Error(`Chrome exited (${code}) before opening DevTools`)))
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

// One headless Chrome with its DevTools client, signed in when a session is given. `close` leaves no process and no
// profile behind.
export async function openBrowser(flag, session = null) {
  const chrome = findChrome(flag)
  if (!chrome) throw new Error('no Chrome or Chromium found (set CHROME_PATH or pass --chrome)')
  const { ws, cleanup } = await launch(chrome)
  const cdp = new Cdp(ws)
  const close = () => { cdp.close(); return cleanup() }
  try {
    await cdp.open()
    // Once per browser and not per page: a token the app renews on the way must not be put back to the old one.
    for (const [i, cookie] of (session?.cookies || []).entries()) {
      await cdp.send('Storage.setCookies', { cookies: [cookie] }).catch(() => { throw new Error(`--session: Chrome refused cookies[${i}]`) })
    }
    cdp.storage = session?.storage || []
  } catch (err) { await close(); throw err }
  return { cdp, chrome, close }
}

// One tab on one address. `load` navigates, waits for the fonts and installs the page kit.
export async function openTab(cdp, url, theme) {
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
  const viewport = (width, height = 900) => s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  const load = async () => {
    const loaded = cdp.once('Page.loadEventFired', sessionId)
    const nav = await s('Page.navigate', { url })
    if (nav.errorText) throw new Error(`could not load ${url}: ${nav.errorText}`)
    await loaded
    await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true')
    await sleep(SETTLE_MS)
    await evaluate(`(${pageKit.toString()})()`)
  }
  const close = () => cdp.send('Target.closeTarget', { targetId }).catch(() => {})
  await Promise.all([s('Page.enable'), s('Runtime.enable')])
  for (const { origin, entries } of cdp.storage) {
    // In a world of its own, so no page can read the entries of another origin. A key the app has written since stays.
    const source = `if (location.origin === ${JSON.stringify(origin)}) try { for (const [k, v] of ${JSON.stringify(entries)}) if (localStorage.getItem(k) === null) localStorage.setItem(k, v) } catch {}`
    await s('Page.addScriptToEvaluateOnNewDocument', { source, worldName: 'esq-session' })
  }
  return { s, evaluate, media, viewport, load, close }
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
        // An <svg> root paints nothing itself: its computed fill is black whatever its shapes are painted.
        if (shape.matches('svg') && shape.querySelector(SHAPES)) continue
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

  // Top-level comma split: `rgb(1, 2, 3) 0px 0px, …` keeps its colour whole.
  function layers(value) {
    const out = ['']
    let depth = 0
    for (const ch of value) {
      if (ch === '(') depth++
      if (ch === ')') depth--
      if (ch === ',' && depth === 0) out.push('')
      else out[out.length - 1] += ch
    }
    return out.map((x) => x.trim())
  }
  function gradientsOf(s) {
    return layers(s.backgroundImage).filter((l) => /^[a-z-]*gradient\(/.test(l)).map((l) => layers(l.slice(l.indexOf('(') + 1, -1))
      .map((stop) => stop.replace(/(\s+-?[\d.]+(%|px|deg))+$/, ''))
      .filter((stop) => CSS.supports('color', stop))
      .map(rgba))
  }
  function shadowsOf(s) {
    return [s.boxShadow, s.textShadow].filter((v) => v && v !== 'none').flatMap(layers).map((l) => {
      const m = l.match(/^(.*?)\s(-?[\d.]+)px\s(-?[\d.]+)px\s([\d.]+)px(?:\s-?[\d.]+px)?(\sinset)?$/)
      return m && { c: rgba(m[1]), x: Number(m[2]), y: Number(m[3]), blur: Number(m[4]), inset: Boolean(m[5]) }
    }).filter(Boolean)
  }
  const ownText = (n) => [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join(' ').trim().replace(/\s+/g, ' ')

  // The painted fill when it can be told from what is behind it, null when the box shows no surface.
  function fillOf(n) {
    const background = rgba(getComputedStyle(n).backgroundColor)
    if (background[3] === 0) return null
    const behind = n.parentElement ? ground(n.parentElement) : null
    const painted = behind ? over(background, behind) : background
    return !behind || painted.some((v, i) => Math.abs(v - behind[i]) >= 2) ? painted : null
  }

  const NOT_A_BOX = 'html,body,main,button,input,select,textarea,summary,label,pre,code,table,td,th,img,picture,video,canvas,iframe,svg,[role=tab],[role=option]'
  const HEADING = 'h1,h2,h3,h4,h5,h6,[role=heading]'

  // A box holding one heading with a small icon above it, and the structure its siblings would share.
  function iconCard(n) {
    if (!n.parentElement || n.querySelectorAll(HEADING).length !== 1) return null
    const top = n.querySelector(HEADING).getBoundingClientRect().top
    const icon = [...n.querySelectorAll('svg,img,i,span,div')].find((x) => {
      const r = x.getBoundingClientRect()
      if (r.width < 8 || r.width > 64 || r.height < 8 || r.height > 64 || r.bottom > top + 2) return false
      if (x.matches('svg,img')) return true
      const t = x.textContent.trim()
      return t ? !/[\p{L}\p{N}]/u.test(t) : x.matches('i')
    })
    return icon ? { shape: `${signature(n)}>${[...n.children].map((c) => c.tagName).join()}`, parent: label(n.parentElement) } : null
  }

  // What the signs are read from: one record per visible element that paints something. No judgment here.
  function marks() {
    const out = []
    const walk = (n, key) => {
      if (n.matches('script,style,noscript,template')) return
      if (visible(n)) {
        const s = getComputedStyle(n)
        const text = ownText(n)
        const r = n.getBoundingClientRect()
        const gradients = gradientsOf(s)
        const shadows = shadowsOf(s)
        const clipsText = gradients.length > 0 && s.backgroundClip.includes('text') && rgba(s.webkitTextFillColor)[3] < 0.5 && Boolean(n.textContent.trim())
        let rail = null
        for (const pseudo of ['::before', '::after']) {
          const p = getComputedStyle(n, pseudo)
          if (p.content === 'none' || p.content === 'normal' || p.display === 'none') continue
          gradients.push(...gradientsOf(p))
          shadows.push(...shadowsOf(p))
          const w = parseFloat(p.width)
          const side = parseFloat(p.left) === 0 ? 'left' : parseFloat(p.right) === 0 ? 'right' : null
          if (p.position === 'absolute' && side && w <= 8 && parseFloat(p.height) >= r.height * 0.8) rail = { side, w, c: rgba(p.backgroundColor) }
        }
        const background = rgba(s.backgroundColor)
        const side = (name) => ({ w: parseFloat(s[`border${name}Width`]), c: rgba(s[`border${name}Color`]) })
        const border = { top: side('Top'), right: side('Right'), bottom: side('Bottom'), left: side('Left') }
        const card = iconCard(n)
        if (text || gradients.length || shadows.length || background[3] > 0 || rail || card || Object.values(border).some((b) => b.w > 0)) {
          const size = parseFloat(s.fontSize)
          const parent = n.parentElement
          out.push({
            key, label: label(n), w: Math.round(r.width), h: Math.round(r.height),
            text, size, ink: rgba(s.color), uppercase: s.textTransform === 'uppercase', tracking: (parseFloat(s.letterSpacing) || 0) / size,
            // An emoji in its own inline element is still inside a sentence when its parent's words come before it.
            midSentence: Boolean(parent && ownText(parent) && !parent.textContent.trim().startsWith(n.textContent.trim())),
            labels: n.matches(`${INTERACTIVE},${HEADING},li`),
            gradients, clipsText, shadows, background, border, rail,
            fill: fillOf(n),
            radius: Math.max(...['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((c) => parseFloat(s[`border${c}Radius`]))),
            boxable: !n.matches(NOT_A_BOX), hasText: Boolean(n.textContent.trim()), iconCard: card,
          })
        }
      }
      if (n.tagName.toLowerCase() !== 'svg') [...n.children].forEach((c, i) => walk(c, `${key}/${i}`))
    }
    walk(document.body, '0')
    return out
  }

  // The same path marks() walks: body is 0, then each child's index.
  function keyOf(n) {
    const path = []
    for (; n !== document.body && n.parentElement; n = n.parentElement) path.unshift([...n.parentElement.children].indexOf(n))
    return ['0', ...path].join('/')
  }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
  const scrollPage = (top) => window.scrollTo({ top, left: 0, behavior: 'instant' })
  const textNodes = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (t) => (t.nodeValue.trim() && !t.parentElement.closest('script,style,noscript,template,svg,select,textarea') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP))
    const out = []
    while (walker.nextNode()) out.push(walker.currentNode)
    return out
  }

  const boxOf = (n) => { const r = n.getBoundingClientRect(); return { top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), left: Math.round(r.left) } }
  // Where the page is now and what it calls itself: a login form can answer at the address asked.
  const arrived = (root = document) => ({ landed: location.href, heading: [...root.querySelectorAll(HEADING)].find(visible)?.textContent.trim().replace(/\s+/g, ' ').slice(0, 80) ?? null })
  const headline = () => { const n = [...document.querySelectorAll('h1')].find(visible); return n ? { key: keyOf(n), label: label(n), box: boxOf(n) } : null }
  // Buttons, tabs and links, in document order.
  function controls() {
    const INLINE = 'a,abbr,b,code,em,i,kbd,label,mark,small,span,strong,sub,sup,u'
    return [...document.querySelectorAll('button,[role=button],[role=tab],a[href]')].filter(visible).map((n) => {
      const floats = (x) => { for (; x !== n; x = x.parentElement) if (/absolute|fixed/.test(getComputedStyle(x).position)) return true; return false }
      const texts = textNodes(n).filter((t) => visible(t.parentElement) && !floats(t.parentElement))
      const rects = texts.flatMap((t) => { const g = document.createRange(); g.selectNodeContents(t); return [...g.getClientRects()] }).filter((x) => x.width > 0).sort((a, b) => a.top - b.top)
      let lines = 0
      let bottom = -Infinity
      for (const x of rects) {
        if ((x.top + x.bottom) / 2 > bottom) { lines++; bottom = x.bottom }
      }
      // A flex button computes `display: block` on its inline children, so one such child is still the label itself;
      // two that hold text are a composed card.
      const blocks = [...n.querySelectorAll('*')].filter((c) => !/^(inline|none|contents)/.test(getComputedStyle(c).display) && texts.some((t) => c.contains(t)))
      const byParent = (c) => c.matches(INLINE) && /flex|grid/.test(getComputedStyle(c.parentElement).display)
      const leaves = blocks.filter((c) => !blocks.some((d) => d !== c && c.contains(d)))
      const chrome = n.closest('header,nav,[role=banner],[role=navigation]')
      return {
        key: keyOf(n), label: label(n), link: n.matches('a:not([role=button],[role=tab])'), box: boxOf(n), lines,
        blockChild: blocks.some((c) => !byParent(c)) || leaves.length > 1,
        filled: fillOf(n) !== null || gradientsOf(getComputedStyle(n)).length > 0,
        // A <header> that holds the headline is the hero, not the page's bar.
        inChrome: Boolean(chrome && !chrome.querySelector('h1')),
      }
    })
  }
  const fold = () => { scrollPage(0); return { headline: headline(), controls: controls() } }

  // Text that takes its room on the page and paints nothing, with what hides it.
  function hidden() {
    const fading = new Set()
    for (const a of document.getAnimations()) {
      if (a.playState === 'finished' || !a.effect?.target || a.effect.pseudoElement) continue
      if (a.effect.getKeyframes().some((k) => 'opacity' in k || 'visibility' in k)) fading.add(a.effect.target)
    }
    const out = new Map()
    for (const t of textNodes(document.body)) {
      const p = t.parentElement
      if (!p.checkVisibility()) continue
      const chain = []
      for (let n = p; n; n = n.parentElement) chain.push([n, getComputedStyle(n)])
      const unseen = chain[0][1].visibility !== 'visible'
      let last = chain.findLastIndex(([, s]) => Number(s.opacity) === 0)
      const by = last >= 0 ? 'opacity 0' : 'visibility hidden'
      if (last < 0) {
        if (!unseen) continue
        while (last + 1 < chain.length && chain[last + 1][1].visibility !== 'visible') last++
      }
      const own = chain.slice(0, last + 1)
      const n = own[last][0]
      if (out.has(n)) continue
      const shut = ([x, s]) => { const r = x.getBoundingClientRect(); return (s.overflowX !== 'visible' || s.overflowY !== 'visible') && (r.width <= 1 || r.height <= 1) }
      out.set(n, {
        key: keyOf(n), label: label(n), by, animated: own.some(([x]) => fading.has(x)), inert: own[0][1].pointerEvents === 'none',
        outOfFlow: own.some(([, s]) => /absolute|fixed/.test(s.position)), collapsed: chain.some(shut),
      })
    }
    return [...out.values()]
  }

  // Moves its element, or changes its box. A bare `offset` is every keyframe's own position in time; offsetPath and
  // offsetDistance are the motion.
  const SPATIAL = /^(transform|translate|scale|rotate|top|left|right|bottom|inset|width|height|margin|padding|offset[a-z])/i
  const spatialKeys = (a) => (a.effect?.getKeyframes?.() || []).flatMap((k) => Object.keys(k)).filter((k) => SPATIAL.test(k))

  // Each text that passes an edge of a box around it, with those boxes from the nearest out. The page's own edge is
  // hscroll's.
  function lines() {
    const moving = new Set(document.getAnimations().filter((a) => a.playState !== 'finished' && !a.effect?.pseudoElement && spatialKeys(a).length).map((a) => a.effect.target))
    const boxes = new Map()
    const read = (n) => {
      if (boxes.has(n)) return boxes.get(n)
      const s = getComputedStyle(n)
      const r = n.getBoundingClientRect()
      const wide = (side) => parseFloat(s[`border${side}Width`])
      const clips = (v) => (/auto|scroll/.test(v) ? 'scroll' : v === 'visible' ? null : 'cut')
      const fill = s.backgroundImage !== 'none' || fillOf(n) !== null
      const line = (side) => fill || (wide(side) > 0 && rgba(s[`border${side}Color`])[3] > 0)
      const box = {
        key: keyOf(n), label: label(n), inline: /^(inline|contents)/.test(s.display), moving: moving.has(n), outOfFlow: /absolute|fixed/.test(s.position),
        flat: /^(inline|contents)$/.test(s.display),
        outer: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
        inner: { left: r.left + wide('Left'), right: r.right - wide('Right'), top: r.top + wide('Top'), bottom: r.bottom - wide('Bottom') },
        clip: { x: clips(s.overflowX), y: clips(s.overflowY) },
        paints: { left: line('Left'), right: line('Right'), top: line('Top'), bottom: line('Bottom') },
        // An ellipsis is drawn only on the box's own inline text, never on a block inside it or a flex item.
        ellipsis: s.textOverflow !== 'clip' && !/flex|grid/.test(s.display), clamp: s.webkitLineClamp !== 'none',
      }
      box.shut = (Boolean(box.clip.x || box.clip.y) && (r.width <= 1 || r.height <= 1)) || /inset\((50|100)%/.test(s.clipPath)
      boxes.set(n, box)
      return box
    }
    const out = []
    for (const t of textNodes(document.body)) {
      const p = t.parentElement
      if (!visible(p)) continue
      const s = getComputedStyle(p)
      const size = parseFloat(s.fontSize)
      const range = document.createRange()
      range.selectNodeContents(t)
      const at = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
      for (const r of range.getClientRects()) {
        if (r.width <= 0) continue
        // A line's rectangle is the font's full ascent and descent, taller than its letters and than a tight line height.
        const half = Math.min(r.height, parseFloat(s.lineHeight) || Infinity, size * 1.2) / 2
        const middle = (r.top + r.bottom) / 2
        at.left = Math.min(at.left, r.left)
        at.right = Math.max(at.right, r.right)
        at.top = Math.min(at.top, middle - half)
        at.bottom = Math.max(at.bottom, middle + half)
      }
      // Pushed off the start of the page: a label for screen readers only.
      if (at.right + window.scrollX <= 0) continue
      const around = []
      let own = true
      for (let n = p; n && n !== document.body; n = n.parentElement) {
        const { inline, flat, ellipsis, clamp, ...box } = read(n)
        // An inline element's box is its text: it neither clips nor holds.
        if (!flat) around.push({ ...box, chosen: { x: own && ellipsis, y: clamp } })
        if (!inline) own = false
      }
      const passes = (b) => at.left < b.inner.left || at.right > b.inner.right || at.top < b.inner.top || at.bottom > b.inner.bottom
      if (around.some(passes)) out.push({ key: keyOf(p), label: label(p), at, boxes: around })
    }
    return out
  }

  // Every rendered <img>: one not loaded yet is scrolled to first, since a lazy image or a script waiting for it to come
  // into view gives it its source only then. Every scroll position is put back.
  async function images() {
    // An upload preview waits hidden, with no source, until a file is picked: nobody sees it.
    const waiting = (n) => !n.currentSrc && !n.getAttribute('src') && !n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    const imgs = [...document.images].filter((n) => n.checkVisibility() && !waiting(n))
    const scrolled = new Map()
    for (const n of imgs) {
      if (n.complete && n.naturalWidth > 0) continue
      for (let p = n.parentElement; p; p = p.parentElement) if (!scrolled.has(p)) scrolled.set(p, [p.scrollLeft, p.scrollTop])
      n.scrollIntoView({ block: 'center', behavior: 'instant' })
      await wait(50)
    }
    const out = await Promise.all(imgs.map(async (n) => {
      // decode() and not naturalWidth alone: an SVG with no intrinsic size loads with a natural width of 0.
      const loaded = await Promise.race([n.decode().then(() => 'ok', () => (n.naturalWidth > 0 ? 'ok' : 'broken')), wait(5000).then(() => 'pending')])
      return { key: keyOf(n), label: label(n), src: (n.currentSrc || n.getAttribute('src') || '').slice(0, 120), state: loaded }
    }))
    for (const [n, [left, top]] of scrolled) n.scrollTo({ left, top, behavior: 'instant' })
    return out.filter((x) => x.state !== 'ok')
  }

  const OVERLAY = 'dialog,[popover],[aria-modal=true],[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[role=tooltip]'
  // What `c`, hit above the text of `p`, paints there. Read up to their common ancestor: what is shared fades both.
  function cover(c, p) {
    const s = getComputedStyle(c)
    const stops = gradientsOf(s).flat()
    let alpha = Math.max(rgba(s.backgroundColor)[3], stops.length ? Math.min(...stops.map((x) => x[3])) : 0)
    let image = c.matches('img,video,canvas,iframe,object,embed,svg,svg *') || /url\(/.test(s.backgroundImage) || (stops.length > 0 && alpha === 0)
    if (!alpha && !image) image = ['::before', '::after'].some((pseudo) => { const q = getComputedStyle(c, pseudo); return q.content !== 'none' && q.content !== 'normal' && (rgba(q.backgroundColor)[3] > 0 || q.backgroundImage !== 'none') })
    let pinned = null
    let clipped = false
    let opacity = 1
    for (let n = c; n && !n.contains(p); n = n.parentElement) {
      const t = getComputedStyle(n)
      opacity *= Number(t.opacity)
      if (t.clipPath !== 'none' || (t.maskImage || 'none') !== 'none' || t.mixBlendMode !== 'normal') clipped = true
      if (/fixed|sticky/.test(t.position)) pinned = n
    }
    if (opacity === 0 || (!alpha && !image)) return null
    const overlay = c.closest(OVERLAY)
    return { cover: label(c), alpha: alpha * opacity, image: image && alpha < 1, clipped, overlay: Boolean(overlay && !overlay.contains(p)), pinned: Boolean(pinned), gapAbove: pinned ? pinned.getBoundingClientRect().top : 0, gapBelow: pinned ? innerHeight - pinned.getBoundingClientRect().bottom : 0 }
  }

  // Three points on every line of text, each hit-tested for what is painted above it. Scrolls the page, then goes back.
  function covers() {
    const modal = document.querySelector('dialog:modal')
    // Hit testing skips `pointer-events: none`, and such an element still paints.
    const hit = document.createElement('style')
    hit.textContent = '*,*::before,*::after{pointer-events:auto!important}'
    document.head.appendChild(hit)
    const start = window.scrollY
    scrollPage(0)
    const out = new Map()
    const unreadPanel = (n) => out.set(n, { key: keyOf(n), label: label(n), unread: 'text scrolled out of this panel was not read' })
    const panelOf = (n) => { for (; n && n !== document.body; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowX + getComputedStyle(n).overflowY)) return n; return null }
    const read = (l, r, { atZero = false, atEnd = false } = {}) => {
      const { p } = l
      const note = (x) => { const key = keyOf(p); const at = `${key} ${x.cover} ${x.unread} ${atEnd}`; if (!out.has(at)) out.set(at, { key, label: label(p), lineHeight: r.height, atZero, atEnd, ...x }) }
      const y = (r.top + r.bottom) / 2
      const boxes = []
      for (let n = p; n && n !== document.body; n = n.parentElement) {
        const s = getComputedStyle(n)
        if (s.clipPath !== 'none') return
        if (s.overflowX !== 'visible' || s.overflowY !== 'visible') boxes.push({ n, r: n.getBoundingClientRect(), scrolls: /auto|scroll/.test(s.overflowX + s.overflowY) })
      }
      for (const x of [r.left + 2, (r.left + r.right) / 2, r.right - 2]) {
        if (x < 0 || x >= innerWidth) continue
        const cut = boxes.find((b) => x < b.r.left || x > b.r.right || y < b.r.top || y > b.r.bottom)
        if (cut) {
          if (cut.scrolls) unreadPanel(cut.n)
          continue
        }
        const stack = document.elementsFromPoint(x, y)
        const own = stack.indexOf(p)
        if (own < 0) { note({ unread: 'could not be found at its own position' }); continue }
        for (const c of stack.slice(0, own)) {
          if (c.contains(p) || p.contains(c)) continue
          const painted = cover(c, p)
          if (painted) note(painted)
        }
      }
    }
    const later = []
    const unpinned = []
    for (const t of textNodes(document.body)) {
      const p = t.parentElement
      if (!visible(p) || p.closest('[inert]') || (modal && !modal.contains(p))) continue
      const range = document.createRange()
      range.selectNodeContents(t)
      const rects = [...range.getClientRects()]
      let pinned = false
      for (let n = p; n; n = n.parentElement) if (/fixed|sticky/.test(getComputedStyle(n).position)) pinned = true
      rects.forEach((r, i) => {
        if (r.width < 4 || r.height < 4) return
        const l = { p, range, i }
        const y = (r.top + r.bottom) / 2
        if (!pinned) unpinned.push(l)
        if (y >= 0 && y < innerHeight) read(l, r, { atZero: true })
        else if (!pinned && y > 0) later.push({ ...l, y })
      })
    }
    const at = (l) => l.range.getClientRects()[l.i]
    const inView = (r) => r && r.top >= 0 && r.bottom <= innerHeight
    for (const l of later.sort((a, b) => a.y - b.y)) {
      if (!inView(at(l))) scrollPage(l.y - innerHeight / 2)
      const r = at(l)
      if (inView(r)) read(l, r)
      else if (r) {
        // The page cannot scroll to it: an app shell scrolls inside its own panel.
        const panel = panelOf(l.p)
        if (panel) unreadPanel(panel)
      }
    }
    // No further scroll brings out a line still under a bottom bar here.
    scrollPage(document.documentElement.scrollHeight)
    for (const l of unpinned) {
      const r = at(l)
      if (inView(r)) read(l, r, { atEnd: true })
    }
    scrollPage(start)
    hit.remove()
    return [...out.values()]
  }

  function spatialMotion() {
    const out = []
    for (const a of document.getAnimations()) {
      if (a.playState !== 'running') continue
      const keys = spatialKeys(a)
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

  window.__esqGate = { rgba, visible, label, ground, fillOf, gradientsOf, tag, snap, markAncestors, targets, hscroll, textContrast, nonText, marks, controls, fold, hidden, lines, images, covers, spatialMotion, finePointer, arrived }
  return true
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const { cdp, chrome, close } = await openBrowser(opts.chrome, opts.session)
  try {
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
      notRead: 'item 5 (first-use, empty, loading and error states rendered): pass each state as its own URL',
      files,
    }
    process.stdout.write(JSON.stringify(out, null, 1) + '\n')
    return code
  } finally {
    await close()
  }
}

async function gateOne(cdp, url, theme, opts) {
  const { s, evaluate, media, viewport, load, close } = await openTab(cdp, url, theme)
  try {
    await s('DOM.enable')
    await s('CSS.enable')
    await media(false)
    await viewport(opts.widths[0])
    await load()

    const result = {
      heading: null,
      finePointer: await evaluate('__esqGate.finePointer()'),
      checked: { controls: 0, textRuns: 0 },
      text: [], focus: [], targets: [], hscroll400: 0, hscroll: [], 'broken-image': [], 'covered-text': [], reducedMotion: [], states: [], nonText: [], names: [], unresolved: [],
    }
    const add = (key, items, where) => { for (const it of items) if (!result[key].includes(`${it}${where}`)) result[key].push(`${it}${where}`) }
    const signs = []
    // One layout failure per element, with every width it shows at.
    const layoutFails = new Map()
    const file = (found, width) => {
      for (const f of found) {
        if (!FAILURES.includes(f.id) || f.unresolved) { signs.push({ ...f, url, theme, width }); continue }
        const at = `${f.id} ${f.key}`
        if (!layoutFails.has(at)) layoutFails.set(at, { ...f, widths: [] })
        layoutFails.get(at).widths.push(width)
      }
    }
    // Asked after the reads, so a page that redirects late is caught too.
    const arrive = async (width) => {
      const { landed, heading } = await evaluate('__esqGate.arrived()')
      const other = strayed(url, landed)
      if (other) signs.push({ id: 'address', element: other.asked, value: `landed on ${other.landed}`, unresolved: true, url, theme, width })
      return heading
    }
    const checkedSigs = new Set()
    const nonTextSeen = new Set()

    // Transitions would leave a forced state mid-flight; the matrix reads end states.
    const noTransition = `(() => { let st = document.getElementById('esq-gate-nt'); if (!st) { st = document.createElement('style'); st.id = 'esq-gate-nt'; st.textContent = '*,*::before,*::after{transition:none!important}'; document.head.appendChild(st) } return true })()`
    const withTransition = `(() => { document.getElementById('esq-gate-nt')?.remove(); return true })()`

    for (const width of opts.widths) {
      await viewport(width)
      await sleep(SETTLE_MS)
      const controls = await evaluate('__esqGate.tag()')
      // First, before images() and covers() scroll: a reveal that waits for a scroll is exactly what this names. At the
      // widths after the first, only what stays hidden once scrolled past is still found.
      file(classifyLayout({ hidden: await evaluate('__esqGate.hidden()'), controls: await evaluate('__esqGate.controls()'), lines: await evaluate('__esqGate.lines()') }), width)
      const where = ` @${width}`
      add('targets', await evaluate(`__esqGate.targets(${opts.target})`), where)
      const tc = await evaluate('__esqGate.textContrast()')
      result.checked.textRuns = Math.max(result.checked.textRuns, tc.checked)
      add('text', tc.fails, where)
      add('unresolved', tc.unresolved, '')
      const nt = await evaluate('__esqGate.nonText()')
      for (const f of nt.fails) if (!nonTextSeen.has(f)) { nonTextSeen.add(f); result.nonText.push(`${f}${where}`) }
      add('unresolved', nt.unresolved, '')
      file(classifySigns(await evaluate('__esqGate.marks()')), width)
      const sideways = await evaluate('__esqGate.hscroll()')
      if (sideways > 0) result.hscroll.push(`${sideways} px${where}`)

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

      // Last at this width, because both scroll the page, and a scroll can start what the reads above must see at rest.
      const images = await evaluate('__esqGate.images()')
      file(classifyLayout({ images, covers: await evaluate('__esqGate.covers()') }), width)
      result.heading = await arrive(width)
    }
    for (const f of layoutFails.values()) result[f.id].push(`${f.element}: ${f.value} @${f.widths.join(',')}`)

    await viewport(FOLD.width, FOLD.height)
    await sleep(SETTLE_MS)
    file(classifyFold(await evaluate('__esqGate.fold()')), FOLD.width)

    await viewport(400)
    await sleep(SETTLE_MS)
    result.hscroll400 = await evaluate('__esqGate.hscroll()')

    await media(true)
    await viewport(opts.widths[0])
    await load()
    await sleep(600)
    result.reducedMotion = (await evaluate('__esqGate.spatialMotion()')).map((m) => `${m} @${opts.widths[0]}`)
    await arrive(opts.widths[0])
    await media(false)

    const findings = FAILURES.flatMap((id) => (Array.isArray(result[id]) ? result[id] : result[id] > 0 ? [`${result[id]} px`] : [])
      .map((element) => ({ id, element, url, theme })))
    result.failureCount = findings.length
    for (const k of [...FAILURES, 'unresolved']) {
      if (Array.isArray(result[k]) && result[k].length > LIST_CAP) result[k] = [...result[k].slice(0, LIST_CAP), `…and ${result[k].length - LIST_CAP} more`]
    }
    return { result, findings: [...findings, ...signs] }
  } finally {
    await close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().then(
    (code) => process.exit(code),
    (err) => { process.stderr.write(JSON.stringify({ error: err.message }) + '\n'); process.exit(2) },
  )
}
