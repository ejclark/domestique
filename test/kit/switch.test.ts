/** The kit's switch and tick (src/kit/switch, ADR 0149): the browser's own checkbox, words that name the thing and not its state. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { onOff, tick } from '../../src/kit/switch/switch.ts';

test('a switch works at once and says so, a tick is a plain one; both stand in the label that names them', () => {
  assert.equal(onOff(['', ' Buzz'], { on: true, id: 'b', row: { class: 'x' } }), '<label class="x"><input id="b" type="checkbox" role="switch" checked data-part="atom.switch"> Buzz</label>');
  assert.equal(tick(['<b>Salt</b>'], { 'data-k': 'salt' }), '<label><b>Salt</b><input type="checkbox" data-k="salt" data-part="atom.tick"></label>');
});
test('a switch nobody can name, or that says another state beside its own, is refused', () => {
  for (const [words, is] of [[[''], {}], [null, {}], [['Buzz'], { on: 'true' }], [['Buzz'], { on: undefined, checked: true }], [['Buzz'], { 'aria-checked': 'true' }], [['Buzz'], { role: 'button' }], [['Buzz'], { 'aria-pressed': 'true' }], [['Buzz'], { 'aria-label': 'Sound' }]] as [string[]|null, Parameters<typeof onOff>[1]][]) assert.throws(() => onOff(words, is), /^Error: atom\.switch: /, JSON.stringify([words, is]));
});
