#!/usr/bin/env node
// pair.mjs — the picked direction beside the built screen, in one image.
//
//   node pair.mjs <direction.html>#<screen> <built file-or-url> --out <image.png>
//                 [--width 390] [--themes light,dark] [--chrome <path>] [--session <file>]
//
// Left, the direction's `<section id="<screen>">` alone, whether its file stacks the sections or shows the one its hash
// names; right, the built page. Same width, first theme given, each side cut at MAX_HEIGHT with the cut named.
//
// `--session` opens the built page signed in, as gate.mjs does, and a built page that settled on another path than the
// one asked is `unresolved`. Prints one JSON object: the image, the address and first heading of each side, and per theme the values an eye misreads in a
// picture, with `differs` naming the kinds that do not match. It never judges likeness: different data and the
// project's own tokens differ too, and the reader decides which difference is drift.
//
// Exit 0: the image was written. Exit 2: it was not (no such section, a page that would not load, no Chrome) — the
// caller states the comparison not made.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { hex, openBrowser, openTab, readSession, sleep, strayed, toUrl } from './gate.mjs'

const MAX_HEIGHT = 2700
const USAGE = 'usage: pair.mjs <direction.html>#<screen> <built file-or-url> --out <image.png> [--width 390] [--themes light,dark] [--chrome <path>] [--session <file>]'

function parseArgs(argv) {
  const opts = { width: 390, themes: ['light', 'dark'], out: null, chrome: null, session: null }
  const urls = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--out') opts.out = argv[++i]
    else if (a === '--width') opts.width = Number(argv[++i])
    else if (a === '--themes') opts.themes = (argv[++i] || '').split(',')
    else if (a === '--chrome') opts.chrome = argv[++i]
    else if (a === '--session') opts.session = readSession(argv[++i])
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`)
    else urls.push(toUrl(a))
  }
  if (urls.length !== 2 || !opts.out) throw new Error(USAGE)
  if (!(Number.isInteger(opts.width) && opts.width > 0)) throw new Error('--width takes a positive integer')
  if (opts.themes.some((t) => !['light', 'dark'].includes(t))) throw new Error('--themes takes light and/or dark')
  opts.section = decodeURIComponent(new URL(urls[0]).hash.slice(1))
  if (!opts.section) throw new Error(`name the screen's section: ${urls[0]}#<screen>`)
  return { ...opts, picked: urls[0], built: urls[1] }
}

// Runs inside the page, after the gate's kit. Brings the screen to rest (scroll reveals passed, entrances finished),
// then returns where the screen sits and what it is painted with. `id` is null for the built page, read whole.
async function readScreen(id) {
  const kit = window.__esqGate
  const root = id === null ? document.body : document.getElementById(id)
  if (!root) return { missing: true }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
  const scrollTo = (top) => window.scrollTo({ top, left: 0, behavior: 'instant' })
  const topOf = () => (id === null ? 0 : root.getBoundingClientRect().top + window.scrollY)
  const bottomOf = () => (id === null ? document.documentElement.scrollHeight : root.getBoundingClientRect().bottom + window.scrollY)
  for (let y = topOf(); y < Math.min(bottomOf(), topOf() + 10000); y += innerHeight) { scrollTo(y); await wait(60) }
  scrollTo(topOf())
  const ending = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
  await Promise.race([Promise.allSettled(ending.map((a) => a.finished)), wait(3000)])

  const r = root.getBoundingClientRect()
  const box = id === null
    ? { x: 0, y: 0, width: innerWidth, height: document.documentElement.scrollHeight }
    // The page's margin around the section belongs to the picture; a section placed off to the side is followed.
    : { x: r.left >= 0 && r.left < innerWidth ? 0 : r.left, y: r.top + window.scrollY, width: r.width, height: r.height }

  const families = new Set()
  const sizes = new Set()
  const grounds = []
  const controls = []
  const radii = new Set()
  const inks = []
  const base = kit.ground(root)
  grounds.push(base || 'image or gradient')
  for (const n of [root, ...root.querySelectorAll('*')]) {
    if (n.closest('script,style,noscript,template') || !kit.visible(n)) continue
    const s = getComputedStyle(n)
    if ([...n.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim())) {
      families.add(s.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''))
      sizes.add(Math.round(parseFloat(s.fontSize) * 2) / 2)
      inks.push(kit.rgba(s.color))
    }
    const at = n.getBoundingClientRect()
    const fill = kit.fillOf(n)
    const gradient = kit.gradientsOf(s).length > 0
    const paint = gradient ? 'image or gradient' : fill
    if (paint && n.matches('button,[role=button],[role=tab],a[href],input,select,textarea')) controls.push(paint)
    else if (paint && at.width >= 120 && at.height >= 64) grounds.push(paint)
    const corner = s.borderTopLeftRadius
    if (parseFloat(corner) > 0 && (paint || n.matches('img,video') || (parseFloat(s.borderTopWidth) > 0 && kit.rgba(s.borderTopColor)[3] > 0))) {
      const px = corner.includes('%') ? (parseFloat(corner) / 100) * at.width : parseFloat(corner)
      radii.add(px * 2 >= Math.min(at.width, at.height) ? 'fully round' : px)
    }
  }
  // An app shell scrolls inside its own panel, the root included, so the picture stops where the panel does. A body whose
  // html leaves overflow visible hands its scroll to the page, which is captured whole.
  const pageScroll = getComputedStyle(document.documentElement).overflowY === 'visible' ? document.body : null
  const panels = [root, ...root.querySelectorAll('*')].filter((n) => n !== pageScroll && /auto|scroll/.test(getComputedStyle(n).overflowY) && n.clientHeight >= innerHeight / 2 && n.scrollHeight > n.clientHeight + 1)
    .map((n) => `${kit.label(n)} scrolls inside itself: ${n.scrollHeight - n.clientHeight} px of it are not in the image`)
  return { ...kit.arrived(root), box, families: [...families], sizes: [...sizes], grounds, controls, radii: [...radii], inks, panels }
}

const KINDS = ['fontFamilies', 'fontSizes', 'inks', 'grounds', 'controls', 'radii']
const distinct = (xs) => [...new Set(xs)]
// A translucent ink keeps its alpha: two strengths of one black are two colours to the eye.
const named = (c) => hex(c) + (c[3] < 1 ? ` at ${Math.round(c[3] * 100)}%` : '')
const colours = (xs) => distinct(xs.map((c) => (Array.isArray(c) ? named(c) : c))).sort()
const valuesOf = (r) => ({
  fontFamilies: r.families.sort(),
  fontSizes: r.sizes.sort((a, b) => a - b),
  inks: colours(r.inks),
  grounds: colours(r.grounds),
  controls: colours(r.controls),
  radii: r.radii.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : typeof a === 'number' ? -1 : 1)),
})
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

async function readSide(cdp, url, id, theme, width, capture) {
  const tab = await openTab(cdp, url, theme)
  try {
    await tab.media(false)
    await tab.viewport(width)
    await tab.load()
    const r = await tab.evaluate(`(${readScreen.toString()})(${JSON.stringify(id)})`)
    if (r.missing) throw new Error(`no section with id "${id}" in ${url}`)
    if (!(r.box.width >= 1 && r.box.height >= 1)) throw new Error(`${id === null ? 'the built page' : `section "${id}"`} renders at zero size in ${url}`)
    const side = { landed: r.landed, heading: r.heading, values: valuesOf(r), panels: r.panels, height: Math.ceil(r.box.height) }
    if (capture) {
      side.shown = Math.min(side.height, MAX_HEIGHT)
      const { data } = await tab.s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: r.box.x, y: r.box.y, width, height: side.shown, scale: 1 } })
      side.png = data
    }
    return side
  } finally {
    await tab.close()
  }
}

// Runs inside an empty page: two labelled columns at the captures' own scale.
async function compose(sides, width) {
  const root = document.createElement('div')
  root.style.cssText = `display:grid;grid-template-columns:${width}px ${width}px;gap:12px 24px;padding:16px;width:max-content;background:#d9d9d9;font:14px/1.4 system-ui,sans-serif;color:#111`
  document.body.style.margin = '0'
  for (const { title, detail } of sides) {
    const p = document.createElement('p')
    p.style.cssText = 'margin:0;overflow-wrap:anywhere'
    const b = document.createElement('b')
    b.textContent = title
    p.append(b, document.createElement('br'), detail)
    root.append(p)
  }
  for (const { png } of sides) {
    const img = new Image()
    img.src = `data:image/png;base64,${png}`
    img.style.cssText = 'display:block;align-self:start'
    root.append(img)
    await img.decode()
  }
  document.body.append(root)
  const { width: w, height: h } = root.getBoundingClientRect()
  return { x: 0, y: 0, width: Math.ceil(w), height: Math.ceil(h), scale: 1 }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const { cdp, chrome, close } = await openBrowser(opts.chrome, opts.session)
  try {
    const reads = {}
    for (const theme of opts.themes) {
      const capture = theme === opts.themes[0]
      reads[theme] = {
        picked: await readSide(cdp, opts.picked, opts.section, theme, opts.width, capture),
        built: await readSide(cdp, opts.built, null, theme, opts.width, capture),
      }
    }
    const theme = opts.themes[0]
    const first = reads[theme]
    const unresolved = []

    // A side that ignores `prefers-color-scheme` shows one theme on both reads: never label it with the one asked for.
    const follows = { picked: true, built: true }
    if (opts.themes.length > 1) {
      const changes = (side) => opts.themes.some((t) => !same(reads[t][side].values, first[side].values))
      const changed = { picked: changes('picked'), built: changes('built') }
      for (const [side, other] of [['picked', 'built'], ['built', 'picked']]) {
        if (changed[side] || !changed[other]) continue
        follows[side] = false
        unresolved.push(`${side}: renders the same in ${opts.themes.join(' and ')}, so it does not follow prefers-color-scheme; find the theme it shows and pass that one alone to --themes`)
      }
    }
    for (const t of opts.themes) {
      const other = strayed(opts.built, reads[t].built.landed)
      if (other) unresolved.push(`built, ${t}: ${other.asked} landed on ${other.landed}`)
    }
    const cut = {}
    for (const side of ['picked', 'built']) {
      if (first[side].height > first[side].shown) cut[side] = `shown to ${first[side].shown} px of ${first[side].height}`
      for (const p of first[side].panels) unresolved.push(`${side}: ${p}`)
    }

    const title = (side, name) => [name, `${opts.width} px`, follows[side] ? theme : 'theme unknown', ...(cut[side] ? [cut[side]] : [])].join(' · ')
    const sheet = await openTab(cdp, 'about:blank', 'light')
    const width = opts.width * 2 + 100
    await sheet.viewport(width)
    const clip = await sheet.evaluate(`(${compose.toString()})(${JSON.stringify([
      { title: title('picked', `Picked: ${opts.section}`), detail: new URL(first.picked.landed).pathname.split('/').pop(), png: first.picked.png },
      { title: title('built', 'Built'), detail: first.built.landed.startsWith('file:') ? new URL(first.built.landed).pathname.split('/').pop() : first.built.landed, png: first.built.png },
    ])}, ${opts.width})`)
    await sleep(50)
    const { data } = await sheet.s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip })
    const image = resolve(opts.out)
    mkdirSync(dirname(image), { recursive: true })
    writeFileSync(image, Buffer.from(data, 'base64'))

    process.stdout.write(JSON.stringify({
      image,
      width: opts.width,
      theme,
      cut,
      landed: { picked: first.picked.landed, built: first.built.landed },
      headings: { picked: first.picked.heading, built: first.built.heading },
      unresolved,
      themes: Object.fromEntries(opts.themes.map((t) => {
        const { picked, built } = reads[t]
        return [t, { differs: KINDS.filter((k) => !same(picked.values[k], built.values[k])), picked: picked.values, built: built.values }]
      })),
      chrome,
    }, null, 1) + '\n')
  } finally {
    await close()
  }
}

main().then(
  () => process.exit(0),
  (err) => { process.stderr.write(JSON.stringify({ error: err.message }) + '\n'); process.exit(2) },
)
