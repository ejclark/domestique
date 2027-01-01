/** The kit's switch and tick (src/kit/switch, ADR 0149): the browser's own checkbox, words that name the thing and not its state, and no switch written any other way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { onOff, tick } from '../../src/kit/switch/switch.js';
import { LATER, boxes, byHand, pages, scripts } from './marks.js';

test('a switch works at once and says so, a tick is a plain one; both stand in the label that names them', () => {
  assert.equal(onOff(['', ' Buzz'], { on: true, id: 'b', row: { class: 'x' } }), '<label class="x"><input id="b" type="checkbox" role="switch" checked data-part="atom.switch"> Buzz</label>');
  assert.equal(tick(['<b>Salt</b>'], { 'data-k': 'salt' }), '<label><b>Salt</b><input type="checkbox" data-k="salt" data-part="atom.tick"></label>');
});
test('a switch nobody can name, or that says another state beside its own, is refused', () => {
  for (const [words, is] of [[[''], {}], [null, {}], [['Buzz'], { on: 'true' }], [['Buzz'], { on: undefined, checked: true }], [['Buzz'], { 'aria-checked': 'true' }], [['Buzz'], { role: 'button' }], [['Buzz'], { 'aria-pressed': 'true' }], [['Buzz'], { 'aria-label': 'Sound' }]]) assert.throws(() => onOff(words, is), /^Error: atom\.switch: /, JSON.stringify([words, is]));
});

/** Words that tell a state instead of a thing: they would be wrong the other way round. */
const STATE = /\b(is (on|off)|turned (on|off)|on now|off now|tap to turn|enabled|disabled)\b/i;
const HOW = 'We have this. Write it with the kit, src/kit/switch/switch.js: onOff() works at once, tick() is saved later or crosses a thing off. Several of a few that look like buttons: src/kit/pick.';
test('no script writes a switch of its own', () => { for (const [f, t] of scripts) if (!LATER.test(f)) assert.deepEqual(byHand(t).switch, [], `${f}: ${HOW}`); });
/** What is wrong with a page's switches and ticks. */
export const wrongSwitches = (html) => boxes(html).filter((b) => b.is.type === 'checkbox' && b.is['data-part'] !== 'atom.pick').flatMap((b) => {
  const { type, role, checked, 'data-part': part, ...is } = b.is;
  if (STATE.test(b.label)) return [`${b.label}: says a state, not a thing`];
  try {
    const right = (part === 'atom.tick' ? tick : onOff)([b.label], { ...is, on: Boolean(checked) }).replace(/^<label>[^<]*|<\/label>$/g, '');
    return right === b.whole ? [] : [`${b.whole}\n  write it as ${right}`];
  } catch (e) { return [`${b.whole}\n  ${e.message}`]; }
});
test('no page writes a switch of its own, and its words name a thing', () => assert.deepEqual(pages.filter(([f]) => !LATER.test(f)).flatMap(([f, t]) => wrongSwitches(t).map((w) => `${f}: ${w}`)), [], HOW));

test('planted, each is caught', () => {
  for (const js of ['`<input type="checkbox">`', "el('input', { type: 'checkbox', checked: true })", "b.setAttribute('role', 'switch')", "{ role: 'checkbox' }", '`<button role="switch">`', '`<div role=\'switch\'>`']) assert.equal(byHand(js).switch.length, 1, js);
  for (const html of ['<label><input type="checkbox"> Buzz</label>', '<input type="checkbox" role="switch" data-part="atom.switch">', '<label><input type="checkbox" data-part="atom.switch"> Buzz</label>', '<label><input type="checkbox" role="switch" data-part="atom.switch"> Sound is on</label>', '<label><input type="checkbox" role="switch" data-part="atom.tick"> Salt</label>']) assert.equal(wrongSwitches(html).length, 1, html);
  for (const js of ["e.target.type === 'checkbox'", "root.querySelector('[role=\"switch\"]')", "a.matches('input[type=\"checkbox\"]')"]) assert.equal(byHand(js).switch.length, 0, js);
});
