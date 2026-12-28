import assert from 'node:assert/strict';
import test from 'node:test';
import { classOf, compare, departs } from '../../plugin/skills/ui/references/apart.mjs';

const side = (over = {}) => ({
  ground: { kind: 'tinted' },
  hue: { degrees: 50 },
  typeface: { kind: 'serif', face: 'Bitter' },
  composition: { order: ['headline', 'text', 'action'], align: 'left', columns: 1 },
  ...over,
});
const board = { composition: { order: ['list', 'headline'], align: 'left', columns: 2 } };

test('a recolour alone is close, and one more axis makes it a choice', () => {
  assert.deepEqual(compare(side(), side({ hue: { degrees: 246 } })), { close: true, differs: ['hue'], unread: [] });
  assert.equal(compare(side(), side({ hue: { degrees: 246 }, ...board })).close, false);
});

test('two hues either side of 0° are one family, and no colour at all is another', () => {
  const differs = (a, b) => compare(side({ hue: { degrees: a } }), side({ hue: { degrees: b } })).differs;
  assert.deepEqual(differs(350, 10), []);
  assert.deepEqual(differs(10, 350), []);
  assert.deepEqual(differs(350, 25), ['hue']);
  assert.deepEqual(differs(null, 0), ['hue']);
});

test('one loaded face is one class whatever generic each stack ends on', () => {
  const face = (stack, name) => side({ typeface: { kind: classOf(stack), face: name } });
  assert.deepEqual(compare(face('Bitter, serif', 'Bitter'), face('Bitter, sans-serif', 'Bitter')).differs, []);
  assert.deepEqual(compare(face('Bitter, serif', 'Bitter'), face('Inter, sans-serif', 'Inter')).differs, ['typeface']);
  assert.deepEqual(compare(face('Bitter, serif', 'Bitter'), face('Inter', 'Inter')).unread, ['typeface']);
});

test('an unread axis gives null only when it would decide', () => {
  const photo = { ground: null };
  assert.equal(compare(side(), side(photo)).close, true);
  assert.deepEqual(compare(side(), side({ ...photo, ...board })), { close: null, differs: ['composition'], unread: ['ground'] });
  assert.equal(compare(side(), side({ ...photo, ...board, hue: { degrees: 246 } })).close, false);
});

test('one direction leaving today is enough, and an unread one is never said to stay', () => {
  const pairs = (...closes) => closes.map((close) => ({ close }));
  assert.equal(departs(pairs(true, false)), true);
  assert.equal(departs(pairs(true, true)), false);
  assert.equal(departs(pairs(true, null)), null);
});
