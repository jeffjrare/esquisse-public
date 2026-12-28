import assert from 'node:assert/strict';
import test from 'node:test';
import { exitCode, parseArgs, reduce } from '../../plugin/skills/ui/references/gate.mjs';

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
