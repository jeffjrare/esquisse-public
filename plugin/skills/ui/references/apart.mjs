#!/usr/bin/env node
// apart.mjs — how far apart two directions are, on the four things an owner tells them apart by.
//
//   node apart.mjs <a.html>#<screen> <b.html>#<screen> [--today <file-or-url>[#<screen>]]
//                  [--width 390] [--session <file>] [--chrome <path>]
//
// Reads the first screen of each `<section id="<screen>">` in the light theme (`--today` without a section is read
// whole) and prints, per side, its ground, hue, typeface and composition, then per pair the axes that differ. `close`
// is true when fewer than two differ, and null when an axis it could not read would decide: that pair is left to the
// eye, never passed. With `--today`, `departs` says whether at least one direction is not close to it.
//
// A sign for the author to act on, never a verdict on quality. Exit 0: the read was made, close or not. Exit 2: it was
// not (no such section, a page that landed on another path, no Chrome).

import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { COLOURED, hex, oklch, openBrowser, openTab, readSession, strayed, toUrl } from './gate.mjs'

const USAGE = 'usage: apart.mjs <a.html>#<screen> <b.html>#<screen> [--today <file-or-url>[#<screen>]] [--width 390] [--session <file>] [--chrome <path>]'
const HEIGHT = 844
const AXES = ['ground', 'hue', 'typeface', 'composition']
const ENOUGH = 2 // axes that must differ for a pair to be a choice

// oklch: below DARK in lightness a ground is dark; below TINTED in chroma a light one is neutral.
const DARK = 0.45
const TINTED = 0.005
const HUE_FAMILY = 30
const COVERS = 0.9 // share of the first screen a box paints to be its ground
const CELL = 6
const INK = 0.15 // share of a line's box its letters paint

// --- The judgment, provable without a browser. A side is { ground, hue, typeface, composition }; an axis that could
// not be read is null.
const hueApart = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d) }

const SAME = {
  ground: (a, b) => a.kind === b.kind,
  hue: (a, b) => (a.degrees === null || b.degrees === null ? a.degrees === b.degrees : hueApart(a.degrees, b.degrees) < HUE_FAMILY),
  typeface: (a, b) => a.kind === b.kind,
  composition: (a, b) => a.align === b.align && a.columns === b.columns && a.order.join() === b.order.join(),
}

export function compare(a, b) {
  const out = { differs: [], unread: [] }
  for (const axis of AXES) {
    const [x, y] = [a[axis], b[axis]]
    // One rendered face is one look, whatever generic either stack ends on.
    if (axis === 'typeface' && x?.face && x.face === y?.face) continue
    if (!x || !y || x.kind === null || y.kind === null) out.unread.push(axis)
    else if (!SAME[axis](x, y)) out.differs.push(axis)
  }
  const close = out.differs.length >= ENOUGH ? false : out.differs.length + out.unread.length >= ENOUGH ? null : true
  return { close, ...out }
}

// Does at least one direction leave today's screen? Null when only an unread axis stands in the way of saying so.
export function departs(pairs) {
  if (pairs.some((p) => p.close === false)) return true
  return pairs.some((p) => p.close === null) ? null : false
}

// --- From the page's measurements to the four values. `paints` are in paint order, each a box relative to the first
// screen and its colour, null for an image, a gradient or a translucent layer over one.
const area = (r) => r.w * r.h

function groundOf(paints, fold) {
  const c = paints.findLast((p) => !p.ink && area(p.box) >= COVERS * area(fold)).c
  if (!c) return null
  const { l, c: chroma } = oklch(c)
  return { kind: l < DARK ? 'dark' : chroma >= COLOURED ? 'coloured' : chroma >= TINTED ? 'tinted' : 'neutral light', paint: hex(c) }
}

// The coloured family covering the most of the screen, each cell counted once for what is painted last on it.
function hueOf(paints, fold) {
  const columns = Math.ceil(fold.w / CELL)
  const rows = Math.ceil(fold.h / CELL)
  const cells = new Int32Array(columns * rows)
  const cover = new Map()
  const add = (c, n) => { const at = c ? hex(c) : null; cover.set(at, { c, n: (cover.get(at)?.n || 0) + n }) }
  paints.forEach((p, i) => {
    if (p.ink) { add(p.c, (INK * area(p.box)) / CELL ** 2); return }
    for (let y = Math.round(p.box.y / CELL); y < Math.min(rows, Math.round((p.box.y + p.box.h) / CELL)); y++) {
      cells.fill(i, y * columns + Math.round(p.box.x / CELL), y * columns + Math.min(columns, Math.round((p.box.x + p.box.w) / CELL)))
    }
  })
  for (const i of cells) add(paints[i].c, 1)

  const coloured = [...cover.values()].filter((x) => x.c).map((x) => ({ ...x, ...oklch(x.c) })).filter((x) => x.c >= COLOURED)
  let best = { n: 0, degrees: null }
  for (const x of coloured) {
    const n = coloured.filter((y) => hueApart(x.h, y.h) < HUE_FAMILY).reduce((sum, y) => sum + y.n, 0)
    if (n > best.n) best = { n, degrees: Math.round(x.h) }
  }
  // A picture larger than every colour may be the one that sets the hue.
  return (cover.get(null)?.n || 0) > best.n ? null : { degrees: best.degrees }
}

const GENERICS = {
  serif: 'serif', 'ui-serif': 'serif', 'sans-serif': 'sans', 'system-ui': 'sans', 'ui-sans-serif': 'sans',
  monospace: 'mono', 'ui-monospace': 'mono', 'ui-rounded': 'other', cursive: 'other', fantasy: 'other',
}
export const classOf = (stack) => GENERICS[stack.split(',').at(-1).trim().toLowerCase()] ?? null

// Items are { role, box, size, oneLine }; a list also carries the boxes of its entries.
function compositionOf(items, align) {
  if (!items.length) return null
  const lead = items.find((i) => i.role === 'headline')
  // One small line over the headline is its label, not what leads.
  const shown = items.filter((i) => !(lead && i.role === 'text' && i.oneLine && i.size < lead.size && i.box.y < lead.box.y))
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
  const blocks = shown.flatMap((i) => i.entries || (['headline', 'text', 'media'].includes(i.role) ? [i.box] : []))
    .filter((b) => b.w >= 80 && b.h >= 40).sort((a, b) => a.x - b.x)
  const beside = (b) => {
    const middle = b.y + b.h / 2
    let n = 0
    let edge = -Infinity
    for (const x of blocks) if (x.y <= middle && x.y + x.h >= middle && x.x >= edge - 1) { n++; edge = x.x + x.w }
    return n
  }
  return { order: [...new Set(shown.map((i) => i.role))], align, columns: Math.max(1, ...blocks.map(beside)) }
}

export function sideOf({ fold, paints, items, headline }, face) {
  return {
    ground: groundOf(paints, fold),
    hue: hueOf(paints, fold),
    typeface: headline && { kind: classOf(headline.stack), stack: headline.stack, face },
    composition: compositionOf(items, headline?.align ?? null),
  }
}

// Runs inside the page, after the gate's kit. Measures the first screen of the section, or of the whole page when `id`
// is null, and marks the headline's text for the font read.
async function readFold(id) {
  const kit = window.__esqGate
  const root = id === null ? document.body : document.getElementById(id)
  if (!root) return { missing: true }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
  if (id !== null) root.scrollIntoView({ block: 'start', inline: 'start', behavior: 'instant' })
  await wait(100)
  const ending = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
  await Promise.race([Promise.allSettled(ending.map((a) => a.finished)), wait(3000)])

  const at = root.getBoundingClientRect()
  const origin = id === null ? { x: 0, y: 0 } : { x: at.left, y: at.top }
  const fold = id === null ? { w: innerWidth, h: innerHeight } : { w: Math.min(at.width, innerWidth), h: Math.min(at.height, innerHeight) }
  if (!(fold.w >= 1 && fold.h >= 1)) return { empty: true }
  // The part of a rectangle on the first screen, or null.
  const clip = (r) => {
    const x = Math.max(0, r.left - origin.x)
    const y = Math.max(0, r.top - origin.y)
    const w = Math.min(fold.w, r.right - origin.x) - x
    const h = Math.min(fold.h, r.bottom - origin.y) - y
    return w > 0 && h > 0 ? { x, y, w, h } : null
  }
  const all = [...root.querySelectorAll('*')].filter((n) => !n.closest('script,style,noscript,template') && kit.visible(n) && clip(n.getBoundingClientRect()))
  const words = (n) => [...n.childNodes].filter((c) => c.nodeType === 3 && c.nodeValue.trim())
  const sizeOf = (n) => parseFloat(getComputedStyle(n).fontSize)
  const rectsOf = (n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].filter((r) => r.width > 0) }

  const base = kit.ground(root)
  const paints = [{ box: { x: 0, y: 0, ...fold }, c: base }]
  // A layer this faint is a texture: it does not change what colour the eye reads.
  const FAINT = 0.2
  const paint = (r, s, fill) => {
    const box = clip(r)
    if (!box || Number(s.opacity) < FAINT) return
    if (s.backgroundImage !== 'none') paints.push({ box, c: null })
    else if (fill) paints.push({ box, c: fill[3] < 1 || Number(s.opacity) < 1 ? null : fill })
  }
  for (const n of all) {
    const s = getComputedStyle(n)
    const r = n.getBoundingClientRect()
    if (n.closest('svg')) {
      const fill = n.matches('path,rect,circle,ellipse,polygon') ? kit.rgba(s.fill) : null
      if (fill?.[3] >= FAINT) paints.push({ box: clip(r), c: s.fill.startsWith('url') ? null : fill })
      continue
    }
    if (n.matches('img,video,canvas,iframe')) paints.push({ box: clip(r), c: null })
    else paint(r, s, kit.fillOf(n))
    for (const pseudo of ['::before', '::after']) {
      const p = getComputedStyle(n, pseudo)
      const layer = !/^(none|normal)$/.test(p.content) && parseFloat(p.width) >= r.width * 0.9 && parseFloat(p.height) >= r.height * 0.9
      const c = kit.rgba(p.backgroundColor)
      if (layer) paint(r, p, c[3] >= FAINT ? c : null)
    }
    for (const t of words(n)) for (const line of rectsOf(t)) {
      const box = clip(line)
      if (box) paints.push({ box, c: kit.rgba(s.color), ink: true })
    }
  }
  // The section's own pseudo-elements paint under everything it holds.
  for (const pseudo of ['::before', '::after']) {
    const p = getComputedStyle(root, pseudo)
    if (/^(none|normal)$/.test(p.content) || Number(p.opacity) < FAINT || parseFloat(p.width) < fold.w * 0.9 || parseFloat(p.height) < fold.h * 0.9) continue
    const c = kit.rgba(p.backgroundColor)
    if (p.backgroundImage !== 'none' || c[3] > 0) paints.splice(1, 0, { box: { x: 0, y: 0, ...fold }, c: p.backgroundImage !== 'none' || c[3] < 1 ? null : c })
  }

  const spoken = all.filter((n) => words(n).length && !n.closest('svg'))
  const lead = all.find((n) => n.matches('h1') && n.textContent.trim()) || all.find((n) => n.matches('h2,h3,h4,h5,h6,[role=heading]') && n.textContent.trim())
    || spoken.reduce((big, n) => (!big || sizeOf(n) > sizeOf(big) ? n : big), null)
  let headline = null
  if (lead) {
    const voice = words(lead).length ? lead : spoken.find((n) => lead.contains(n))
    voice?.setAttribute('data-esq-headline', '')
    const s = getComputedStyle(voice || lead)
    const rects = rectsOf(lead)
    const before = Math.min(...rects.map((r) => r.left)) - origin.x
    const after = fold.w - (Math.max(...rects.map((r) => r.right)) - origin.x)
    const set = s.textAlign.replace('-webkit-', '')
    const rtl = s.direction === 'rtl'
    // A headline can be centred by its container while its own text stays at the start.
    const placed = Math.abs(before - after) <= 4 && before > fold.w * 0.15 ? 'center' : before > after + fold.w * 0.25 ? 'right' : null
    const align = set === 'center' ? 'center' : placed || (set === 'right' || set === (rtl ? 'start' : 'end') ? 'right' : 'left')
    headline = { stack: s.fontFamily, align, voiced: Boolean(voice) }
  }

  const holds = (n) => Boolean(lead && n !== lead && n.contains(lead))
  const kindOf = (n) => [n.tagName, ...[...n.classList].sort()].join('.')
  const seen = new Set(all)
  // The entries of a list: its own, or three siblings or more built alike.
  const entriesOf = (n) => {
    const kids = [...n.children].filter((c) => seen.has(c) && c.textContent.trim())
    if (n.matches('ul,ol,dl,table,[role=list],[role=table],[role=grid]')) return kids.length ? kids : null
    const alike = kids.filter((c) => c.matches('div,article,a,section,figure,li') && !/^inline/.test(getComputedStyle(c).display) && kindOf(c) === kindOf(kids[0]))
    return alike.length >= 3 && alike.length === kids.length ? kids : null
  }
  const items = []
  const add = (role, n, more) => { const box = clip(n.getBoundingClientRect()); items.push({ role, box, size: sizeOf(n), oneLine: n.getBoundingClientRect().height < sizeOf(n) * 2, ...more }) }
  const walk = (n) => {
    if (n.matches('nav,[role=navigation],[role=tablist],script,style,noscript,template') || (n.matches('header,[role=banner]') && !holds(n) && n !== lead)) return
    if (seen.has(n) && !holds(n)) {
      const s = getComputedStyle(n)
      const r = n.getBoundingClientRect()
      const large = r.width >= 64 && r.height >= 64
      if (n === lead) return add('headline', n)
      if (n.matches('button,[role=button],summary,input[type=submit],input[type=button]') || (n.matches('a[href]') && (kit.fillOf(n) || kit.gradientsOf(s).length || parseFloat(s.borderTopWidth) > 0) && r.height < 96)) return add('action', n)
      if (n.matches('input,select,textarea')) return add('field', n)
      if (n.matches('img,video,canvas,iframe,svg')) return large ? add('media', n) : undefined
      if (large && s.backgroundImage.includes('url(') && !n.textContent.trim()) return add('media', n)
      const entries = entriesOf(n)
      if (entries) return add('list', n, { entries: entries.map((c) => clip(c.getBoundingClientRect())) })
      if (words(n).length && !n.matches('label')) add('text', n)
    }
    for (const c of n.children) walk(c)
  }
  for (const c of root.children) walk(c)
  return { ...kit.arrived(root), fold: { x: 0, y: 0, ...fold }, paints, items, headline }
}

async function readSide(cdp, url, id, width) {
  const tab = await openTab(cdp, url, 'light')
  try {
    await tab.media(false)
    await tab.viewport(width, HEIGHT)
    await tab.load()
    const r = await tab.evaluate(`(${readFold.toString()})(${JSON.stringify(id)})`)
    if (r.missing) throw new Error(`no section with id "${id}" in ${url}`)
    if (r.empty) throw new Error(`section "${id}" renders at zero size in ${url}`)
    const other = strayed(url, r.landed)
    if (other) throw new Error(`${other.asked} landed on ${other.landed}`)
    let face = null
    if (r.headline?.voiced) {
      await tab.s('DOM.enable')
      await tab.s('CSS.enable')
      const { root } = await tab.s('DOM.getDocument', { depth: 0 })
      const { nodeId } = await tab.s('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-esq-headline]' })
      const { fonts } = await tab.s('CSS.getPlatformFontsForNode', { nodeId })
      face = fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0]?.familyName ?? null
    }
    return { screen: id, landed: r.landed, heading: r.heading, ...sideOf(r, face) }
  } finally {
    await tab.close()
  }
}

// The section an address names; a hash router's route is part of the address instead.
const sectionOf = (url) => { const { hash } = new URL(url); return /^#!?\//.test(hash) ? null : decodeURIComponent(hash.slice(1)) || null }

function parseArgs(argv) {
  const opts = { width: 390, today: null, chrome: null, session: null }
  const urls = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--today') opts.today = toUrl(argv[++i] || '')
    else if (a === '--width') opts.width = Number(argv[++i])
    else if (a === '--chrome') opts.chrome = argv[++i]
    else if (a === '--session') opts.session = readSession(argv[++i])
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`)
    else urls.push(toUrl(a))
  }
  if (urls.length !== 2) throw new Error(USAGE)
  if (!(Number.isInteger(opts.width) && opts.width > 0)) throw new Error('--width takes a positive integer')
  for (const u of urls) if (!sectionOf(u)) throw new Error(`name the screen's section: ${u}#<screen>`)
  return { ...opts, urls }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const { cdp, chrome, close } = await openBrowser(opts.chrome, opts.session)
  try {
    const read = (url) => readSide(cdp, url, sectionOf(url), opts.width)
    const a = await read(opts.urls[0])
    const b = await read(opts.urls[1])
    const out = { width: opts.width, a, b, pair: compare(a, b) }
    if (opts.today) {
      const today = await read(opts.today)
      const against = { a: compare(a, today), b: compare(b, today) }
      Object.assign(out, { today, against, departs: departs([against.a, against.b]) })
    }
    process.stdout.write(JSON.stringify({ ...out, chrome }, null, 1) + '\n')
  } finally {
    await close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().then(
    () => process.exit(0),
    (err) => { process.stderr.write(JSON.stringify({ error: err.message }) + '\n'); process.exit(2) },
  )
}
