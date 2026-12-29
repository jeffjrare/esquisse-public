import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { classifyFold, classifyLayout, classifySigns, exitCode, parseArgs, reduce } from '../../plugin/skills/ui/references/gate.mjs';

const PAGE = 'https://example.test/';
const at = (finding, width = 390, theme = 'light') => ({ url: PAGE, theme, width, ...finding });
const gradient = { id: 'gradient-text', key: '0/1', element: 'h1 "Ship faster"', value: 'text painted by a gradient' };

test('a sign never fails the run, and a failure still does', () => {
  const signsOnly = reduce([at(gradient)]);
  assert.equal(exitCode(signsOnly), 0);
  assert.equal(signsOnly.signs[0].kind, 'default');
  const both = reduce([at(gradient), at({ id: 'text', element: '"Pay" 2:1' })]);
  assert.equal(exitCode(both), 1);
  assert.equal(both.signs.length, 1);
});

test('one element is one sign, carrying every width and theme it shows at', () => {
  const { signs } = reduce([at(gradient, 390), at(gradient, 1280), at(gradient, 390, 'dark'), at({ ...gradient, key: '0/2' }, 390)]);
  assert.deepEqual(signs.map((s) => [s.widths, s.themes]), [[[390, 1280], ['light', 'dark']], [[390], ['light']]]);
});

test('a lift moves its sign alone, keeping the evidence and the reason', () => {
  const { lifts } = parseArgs([PAGE, '--lift', 'gradient-text=the brand mark = a gradient']);
  const glow = { id: 'coloured-glow', key: '0/3', element: 'div.card', value: '#3b82f6' };
  const { signs, lifted } = reduce([at(gradient), at(glow)], lifts);
  assert.deepEqual(signs.map((s) => s.id), ['coloured-glow']);
  assert.equal(lifted.length, 1);
  assert.equal(lifted[0].reason, 'the brand mark = a gradient');
  assert.equal(lifted[0].element, gradient.element);
  assert.equal(lifted[0].value, gradient.value);
});

test('a finding no classifier could decide is unresolved, never a sign or a failure', () => {
  const out = reduce([at({ ...gradient, unresolved: true }), at({ id: 'text', element: 'p', unresolved: true })]);
  assert.equal(exitCode(out), 0);
  assert.deepEqual([out.signs.length, out.unresolved.length], [0, 2]);
});

test('a lift is refused on a failure, on an unknown id and without a reason', () => {
  assert.throws(() => parseArgs([PAGE, '--lift', 'text=we like it pale']), /never lifted/);
  assert.throws(() => parseArgs([PAGE, '--lift', 'gradient=typo']), /no such sign/);
  assert.throws(() => parseArgs([PAGE, '--lift', 'gradient-text']), /needs a reason/);
});

// A record as the page returns it, painting nothing until a case says what it paints.
const CLEAR = [0, 0, 0, 0];
const NAVY = [20, 30, 60, 1];
const BLUE = [59, 130, 246, 1];
const PURPLE = [147, 51, 234, 1];
const none = { w: 0, c: CLEAR };
const line = { w: 1, c: NAVY };
const box = (over = {}) => ({
  key: '0/0', label: 'div', w: 300, h: 200, text: '', size: 16, ink: NAVY, uppercase: false, tracking: 0, midSentence: false,
  labels: false, gradients: [], clipsText: false, shadows: [], background: CLEAR, fill: null, radius: 0, rail: null,
  border: { top: none, right: none, bottom: none, left: none }, boxable: true, hasText: true, iconCard: null, ...over,
});
const framed = { top: line, right: line, bottom: line, left: line };
const shadow = (over) => ({ x: 0, y: 0, blur: 20, inset: false, c: BLUE, ...over });
const tiles = (n, over) => Array.from({ length: n }, (_, i) => box({ key: `0/2/${i}`, iconCard: { shape: 'DIV>svg,H3,P', parent: 'div.grid' }, ...over }));
const texts = (sizes) => sizes.map((size, i) => box({ key: `0/${i}`, text: 'words', size }));

// [sign, what must be named, the near miss that must not be]
const PAIRS = [
  ['gradient-text', [box({ clipsText: true, gradients: [[NAVY, NAVY]] })], [box({ gradients: [[NAVY, NAVY]], text: 'on a gradient' })]],
  ['purple-blue-gradient', [box({ gradients: [[BLUE, PURPLE]] })], [box({ gradients: [[BLUE, [30, 64, 175, 1]]] }), box({ gradients: [[PURPLE, [107, 33, 168, 1]]] })]],
  ['side-stripe', [box({ radius: 8, border: { ...framed, left: { w: 4, c: BLUE } } })], [box({ radius: 8, border: framed }), box({ border: { ...framed, left: { w: 4, c: BLUE } } })]],
  ['side-stripe', [box({ radius: 8, rail: { side: 'left', w: 4, c: BLUE } })], [box({ radius: 8, rail: { side: 'left', w: 4, c: [90, 90, 92, 1] } })]],
  ['card-in-card', [box({ key: '0/1', border: framed }), box({ key: '0/1/0/0', border: framed })], [box({ key: '0/1', border: framed }), box({ key: '0/1/0' }), box({ key: '0/1/0/0' }), box({ key: '0/10', border: framed })]],
  ['zero-chroma-neutrals', [box({ background: [245, 245, 245, 1] })], [box({ background: [246, 244, 238, 1] }), box({ background: [255, 255, 255, 1], text: 'ink', ink: [0, 0, 0, 1] })]],
  ['font-sizes', texts([12, 13, 14, 16, 18, 20, 40]), texts([12, 14, 16, 18, 20, 40, 40])],
  ['tracked-caps', [box({ text: 'Our platform', size: 12, uppercase: true, tracking: 0.1 })], [box({ text: 'HARBOUR', size: 20, tracking: 0.1 }), box({ text: 'FAQ', size: 14 })]],
  ['emoji-icon', [box({ text: '🚀' })], [box({ text: 'We ship 🚀 today', labels: true }), box({ text: '⚓', midSentence: true }), box({ text: '© 2026', labels: true })]],
  ['emoji-icon', [box({ text: '✨ Generate', labels: true })], [box({ text: '3 boats', labels: true })]],
  ['coloured-glow', [box({ shadows: [shadow()] })], [box({ shadows: [shadow({ y: 8 }), shadow({ c: [0, 0, 0, 0.2] }), shadow({ blur: 0 })] })]],
  ['identical-icon-cards', tiles(3), [...tiles(2), ...tiles(1, { key: '0/3/0' })]],
];
for (const [id, sign, nearMiss] of PAIRS) {
  test(`${id} is named, its near miss is not`, () => {
    const found = classifySigns(sign).filter((f) => f.id === id);
    assert.equal(found.length, 1);
    assert.ok(found[0].element && found[0].value);
    assert.deepEqual(classifySigns(nearMiss).filter((f) => f.id === id), []);
  });
}

const text = (over = {}) => ({
  key: '0/1', label: 'p "Berths"', lineHeight: 24, atZero: true, cover: 'div.card', alpha: 1, image: false, clipped: false,
  overlay: false, pinned: false, gapAbove: 0, gapBelow: 840, ...over,
});

test('text under an opaque element fails, and an undecidable cover is unresolved', () => {
  const failed = reduce(classifyLayout({ covers: [text()] }).map((f) => at(f)));
  assert.equal(exitCode(failed), 1);
  for (const unsure of [{ alpha: 0.6 }, { clipped: true }, { image: true }]) {
    const out = reduce(classifyLayout({ covers: [text(unsure)] }).map((f) => at(f)));
    assert.deepEqual([out.failures.length, out.unresolved.length], [0, 1]);
  }
});

test('an opaque cover is reported over a translucent one on the same text, in either order', () => {
  for (const covers of [[text({ alpha: 0.5 }), text()], [text(), text({ alpha: 0.5 })]]) {
    assert.deepEqual(classifyLayout({ covers }).map((f) => Boolean(f.unresolved)), [false]);
  }
});

test('a pinned cover fails only where no scroll can clear it, and a dialog never does', () => {
  assert.equal(classifyLayout({ covers: [text({ pinned: true })] }).length, 1);
  const cleared = [text({ pinned: true, atZero: false }), text({ pinned: true, gapAbove: 840 }), text({ overlay: true })];
  assert.deepEqual(classifyLayout({ covers: cleared }), []);
  const bottomBar = { pinned: true, atZero: false, atEnd: true, gapAbove: 840 };
  assert.deepEqual(classifyLayout({ covers: [text({ ...bottomBar, gapBelow: 0 })] }).map((f) => f.unresolved), [true]);
  assert.deepEqual(classifyLayout({ covers: [text(bottomBar)] }), []);
});

test('an image that did not load or has no source fails; one still loading is unresolved', () => {
  const image = (state, src = 'a.jpg') => ({ key: '0/2', label: 'img', src, state });
  const out = reduce(classifyLayout({ images: [image('broken'), image('broken', ''), image('pending')] }).map((f) => at(f)));
  assert.deepEqual([out.failures.length, out.unresolved.length], [2, 1]);
});

const control = (over = {}) => ({
  key: '0/3', label: 'button "Start"', link: false, filled: true, inChrome: false, lines: 1, blockChild: false,
  box: { top: 300, bottom: 348, left: 24, right: 200 }, ...over,
});

test('a label on two lines is named, a composed card or a plain link is not', () => {
  assert.deepEqual(classifyLayout({ controls: [control({ lines: 2 }), control({ lines: 2, link: true })] }).map((f) => f.id), ['wrapped-label', 'wrapped-label']);
  assert.deepEqual(classifyLayout({ controls: [control(), control({ lines: 2, blockChild: true }), control({ lines: 2, link: true, filled: false })] }), []);
});

test('text hidden at rest is named, a tooltip, a scroll-driven reveal and a shut panel are not', () => {
  const text = (over = {}) => ({ key: '0/4', label: 'p "Later"', by: 'opacity 0', animated: false, inert: false, outOfFlow: false, collapsed: false, ...over });
  assert.deepEqual(classifyLayout({ hidden: [text()] }).map((f) => f.id), ['hidden-at-rest']);
  assert.deepEqual(classifyLayout({ hidden: [text({ outOfFlow: true }), text({ inert: true }), text({ animated: true }), text({ collapsed: true })] }), []);
});

test('text its box cuts or lets out is named, a chosen cut and a label off its box are not', () => {
  const edges = (right, bottom = 100) => ({ left: 0, right, top: 0, bottom });
  const around = (over = {}) => ({
    key: '0/5', label: 'div.card', outer: edges(200), inner: edges(200), clip: { x: null, y: null }, paints: {}, chosen: {},
    moving: false, shut: false, outOfFlow: false, ...over,
  });
  const paints = { left: true, right: true, top: true, bottom: true };
  const clip = { x: 'cut', y: 'cut' };
  const line = (boxes, at = { left: 10, right: 240, top: 10, bottom: 30 }) => ({ key: '0/5/0', label: 'p "Email"', at, boxes });
  const read = (...args) => classifyLayout({ lines: [line(...args)] });

  assert.deepEqual(read([around({ paints })]).map((f) => [f.id, f.value]), [['cut-text', 'runs out by 40 px at the right of div.card']]);
  assert.deepEqual(read([around({ clip })]).map((f) => [f.id, f.value]), [['cut-text', 'cut by 40 px at the right of div.card']]);
  // An ellipsis that is itself cut further out no longer shows.
  assert.equal(read([around({ clip, chosen: { x: true } }), around({ clip, inner: edges(120) })]).length, 1);

  // Scrolling the panel never brings back what the box around the panel cuts.
  const panel = (right) => around({ clip: { x: 'scroll', y: 'scroll' }, inner: edges(right), outer: edges(right) });
  assert.deepEqual(read([panel(300), around({ clip })]).map((f) => [f.id, f.value]), [['cut-text', 'cut by 40 px at the right of div.card']]);

  const quiet = [
    [around({ clip, chosen: { x: true }, paints })],
    [panel(200), around({ clip })],
    [around({ clip: { x: 'scroll', y: 'scroll' } }), around({ paints })],
    [around({ clip, shut: true })],
    [around({ outOfFlow: true }), around({ paints })],
    [around({ moving: true }), around({ clip })],
    [around({ paints: { left: true } })],
  ];
  for (const boxes of quiet) assert.deepEqual(read(boxes), []);
  const tall = { left: 10, right: 90, top: 10, bottom: 160 };
  assert.deepEqual(read([around({ clip, chosen: { y: true } })], tall), []);
  assert.deepEqual(read([around({ paints })], { left: 10, right: 200.8, top: 10, bottom: 30 }), []);
  assert.deepEqual(read([panel(200), around({ clip })], { left: 10, right: 90, top: 220, bottom: 240 }), []);
  assert.deepEqual(read([around({ clip })], { left: 220, right: 300, top: 10, bottom: 30 }).map((f) => f.unresolved), [true]);
});

test('the fold names the headline and the first filled action of the page itself', () => {
  const low = { top: 780, bottom: 828, left: 24, right: 200 };
  const headline = { key: '0/1', label: 'h1 "Berths"', box: low };
  assert.deepEqual(classifyFold({ headline, controls: [control({ inChrome: true }), control({ filled: false }), control({ box: low })] }).map((f) => f.element), [headline.label, 'button "Start"']);
  const skipLink = control({ link: true, box: { top: -60, bottom: -12, left: 0, right: 120 } });
  assert.deepEqual(classifyFold({ headline: null, controls: [skipLink, control(), control({ box: low })] }), []);
  assert.equal(classifyFold({ headline: null, controls: [skipLink, control({ box: low })] }).length, 1);
});

test('a session file is read per host and per origin, and a refusal never echoes the secret it holds', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'esq-session-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'session.json');
  const read = (content) => {
    writeFileSync(file, content);
    return parseArgs([PAGE, '--session', file]).session;
  };
  const cookie = { name: 'sid', value: 's3cret', domain: 'example.test', path: '/', expires: -1, httpOnly: true, secure: true, sameSite: 'Lax' };
  const { cookies, storage } = read(JSON.stringify({
    cookies: [cookie, { ...cookie, domain: '.example.test' }],
    origins: [{ origin: PAGE, localStorage: [{ name: 'token', value: 's3cret' }] }],
  }));
  assert.deepEqual(cookies.map((c) => [c.value, c.url, c.domain, c.expires]), [['s3cret', PAGE, undefined, undefined], ['s3cret', undefined, '.example.test', undefined]]);
  assert.deepEqual(storage, [{ origin: 'https://example.test', entries: [['token', 's3cret']] }]);

  const refused = [
    ['s3cret', /not JSON/],
    [JSON.stringify({ token: 's3cret' }), /neither/],
    [JSON.stringify({ cookies: [{ ...cookie, domain: 's3cret/' }] }), /cookies\[0\]\.domain/],
    [JSON.stringify({ origins: [{ origin: PAGE, localStorage: [{ name: 's3cret', value: 1 }] }] }), /origins\[0\]\.localStorage\[0\]\.value/],
  ];
  for (const [content, field] of refused) {
    assert.throws(() => read(content), (err) => field.test(err.message) && !err.message.includes('s3cret'));
  }
});
