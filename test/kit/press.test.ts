/** The kit's plain button (src/kit/press, ADR 0145): exactly what it is given, what follows from its values, no way to write a lie beside them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { action, actionNode, type Press } from '../../src/kit/press/button.ts';

const END = (does) => ` data-part="atom.action" data-does="${does}"`;

test('it writes what it is given, in that order, says which part it is and what a press does', () => {
  assert.equal(action('Try again', { does: 'run', class: 'dv-go', 'data-do': 'copy', type: 'button' }), `<button class="dv-go" data-do="copy" type="button"${END('run')}>Try again</button>`);
});

test('disabled is there or not; data says true and false in words; 0 and an empty value are values', () => {
  assert.equal(action('Back', { does: 'open', disabled: true }), `<button disabled${END('open')}>Back</button>`);
  assert.equal(action('Back', { does: 'open', disabled: false, id: undefined, name: null }), `<button${END('open')}>Back</button>`);
  assert.equal(action('Open', { does: 'open', 'data-n': 0, 'data-open': '', 'data-on': true }), `<button data-n="0" data-open="" data-on="true"${END('open')}>Open</button>`);
});

test('a button without a type stays one without, so it still sends its form', () => {
  assert.doesNotMatch(action('Save', { does: 'save' }), /type=/);
});

test('open and its name follow from values: whether it stands open, and what the name says behind the words', () => {
  assert.equal(action('Hide it', { does: 'open', open: true }), `<button aria-expanded="true"${END('open')}>Hide it</button>`);
  assert.equal(action('See it', { does: 'open', open: false }), `<button aria-expanded="false"${END('open')}>See it</button>`);
  assert.equal(action('Remove', { does: 'delete', about: ' the red one' }), `<button aria-label="Remove the red one"${END('delete')}>Remove</button>`);
});

test('its name holds its words, wherever they stand in it', () => {
  assert.equal(action('How am I doing?', { does: 'run', named: 'Ask the coach: how am I doing, and what next?' }), `<button aria-label="Ask the coach: how am I doing, and what next?"${END('run')}>How am I doing?</button>`);
  assert.throws(() => action('Next day', { does: 'open', named: 'Delete the plan' }), /leaves out its words/);
  assert.throws(() => action('1', { does: 'save', named: '11 reps' }), /leaves out its words/, 'whole words: 1 isn\'t in 11');
  assert.match(action('−', { does: 'save', named: 'Lighter' }), /aria-label="Lighter"/, 'a sign has no word to hold');
  assert.equal(action('Use 8', { does: 'save', named: undefined, about: null }), `<button${END('save')}>Use 8</button>`, 'nothing given is nothing said, as with its other values');
});

test('as an element it is the same button, and one press is one call', () => {
  const made = [], doc = { createElement: (tag) => { const b = { tag, marks: [], on: [], setAttribute: (k, v) => b.marks.push([k, v]), addEventListener: (...a) => b.on.push(a) }; made.push(b); return b; } } as unknown as Document;
  const go = () => {}, is: Press = { does: 'delete', type: 'button', class: undefined, hidden: true, disabled: false, 'data-n': true, open: false, about: ' the red one' };
  actionNode('Remove', is, go, doc);
  const [b] = made;
  assert.equal(`<${b.tag}${b.marks.map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${v}"`)).join('')}>${b.textContent}</${b.tag}>`, action('Remove', is));
  assert.deepEqual([made.length, b.on], [1, [['click', go]]]);
  actionNode('Go', { does: 'run' }, null, doc);
  assert.equal(made[1].on.length, 0);
  assert.throws(() => actionNode('Go', {} as Press, go, doc), /say what the press does/);
});

test('a lie is refused: each of these could be written when the button took any attribute', () => {
  const lies: Record<string, [string, Record<string, unknown>]> = {
    'nothing said of what it does': ['Forget these', {}],
    'a word nobody knows': ['Forget these', { does: 'forget' }],
    'a word that every object has': ['Forget these', { does: 'toString' }],
    'pressed, on a button that only opens': ['How it works', { does: 'open', 'aria-pressed': 'true' }],
    'the name of another button': ['Next day', { does: 'open', 'aria-label': 'Delete the plan' }],
    'looks on, says off': ['Louder', { does: 'run', class: 'td-quiet is-on' }],
    'open written by hand': ['See it', { does: 'open', 'aria-expanded': 'false' }],
    'open that is a word': ['See it', { does: 'open', open: 'false' }],
    'dressed as something else': ['Louder', { does: 'run', role: 'switch' }],
    'another part\'s name': ['Louder', { does: 'run', 'data-part': 'atom.number' }],
    'two attributes in one': ['Louder', { does: 'run', 'id="x" aria-pressed': 'true' }],
    'a picture': ['<svg></svg>', { does: 'open' }],
    'no words': [' ', { does: 'open' }],
  };
  for (const [what, [words, is]] of Object.entries(lies)) assert.throws(() => action(words, is as Press), /^Error: atom\.action: /, what);
  assert.throws(() => action('Forget these', undefined as never), 'no values at all');
  assert.equal(action('Go', { does: 'run', class: 'a" aria-pressed="true' }), `<button class="a&quot; aria-pressed=&quot;true"${END('run')}>Go</button>`, 'a quote ends no value');
});
