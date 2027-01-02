/** The kit's field (src/kit/type, ADR 0149): a name that stays, a fault said in words beside it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, fieldNode, copyBox, sayWrong } from '../../src/kit/type/field.ts';
import { FakeDoc } from './fake-doc.ts';
import { madeUp } from '../../tools/types/made-up.mts';

test('it writes its box with its words, and says which part it is', () => {
  assert.equal(field(['Athlete ID '], { id: 'a', placeholder: 'i1' }), '<label>Athlete ID <input id="a" type="text" placeholder="i1" data-part="atom.field"></label>');
  assert.equal(field(['<span>Day</span>'], { kind: 'date', name: 'd', value: 'a"b', row: { class: 'x' } }), '<label class="x"><span>Day</span><input type="date" name="d" value="a&quot;b" data-part="atom.field"></label>');
  assert.equal(field(null, { kind: 'long', rows: 2, named: 'Code', says: 'why' }), '<textarea rows="2" aria-describedby="why" aria-label="Code" data-part="atom.field"></textarea>');
  assert.equal(copyBox({ named: 'The list', id: 'raw', hidden: true }), '<textarea id="raw" readonly hidden aria-label="The list" data-part="atom.copybox"></textarea>');
});

test('as an element it is the same box', () => {
  const row = fieldNode(['Key'], { kind: 'password', name: 'k', spellcheck: 'false' }, madeUp(new FakeDoc())), box = row.children.at(-1);
  assert.deepEqual([row.tag, row.textContent, box.type, box.getAttribute('name'), box.getAttribute('spellcheck'), box.dataset.part], ['label', 'Key', 'password', 'k', 'false', 'atom.field']);
});

test('a field nobody can name, or one that is another part, is refused', () => {
  const lies: Record<string, [string[]|null, Record<string, unknown>]> = { 'no words': [null, {}], 'only what goes as he types': [null, { placeholder: 'Name' }], 'empty words': [['<b></b>'], {}], 'a number': [['Age'], { kind: 'number' }], 'a tick': [['Yes'], { kind: 'checkbox' }], 'a type by hand': [['Age'], { type: 'number' }], 'wrong by hand': [['Age'], { 'aria-invalid': 'true' }], 'a name by hand': [['Age'], { 'aria-label': 'Height' }] };
  for (const [what, [words, is]] of Object.entries(lies)) assert.throws(() => field(words, is as Parameters<typeof field>[1]), /^Error: atom\.field: /, what);
  assert.throws(() => copyBox({} as Parameters<typeof copyBox>[0]), /atom\.copybox: say its name/);
});

test('what is wrong is said under it and by the box itself, and goes when it is right', () => {
  const doc = new FakeDoc(), label = doc.createElement('label'), box = doc.createElement('input');
  box.id = 'k'; label.append('Key', box); doc.body.append(label);
  sayWrong(box, 'That is no key.'); sayWrong(box, 'Still no key.');
  const line = doc.getElementById('wrong-k');
  assert.deepEqual([line.textContent, line.dataset.said, box.getAttribute('aria-invalid'), box.getAttribute('aria-describedby')], ['Still no key.', '', 'true', 'wrong-k']);
  sayWrong(box, null);
  assert.deepEqual([doc.body.children.length, box.getAttribute('aria-invalid'), box.getAttribute('aria-describedby')], [1, null, null]);
});

test('two boxes with no id of their own each have their line under themselves', () => {
  const doc = new FakeDoc(), [a, b] = [0, 1].map(() => { const label = doc.createElement('label'), box = doc.createElement('input'); label.append('Reps', box); doc.body.append(label); return box; });
  sayWrong(a, 'From 1 to 30.'); sayWrong(b, 'From 2 to 300.');
  const [one, two] = [a, b].map((x) => doc.getElementById(x.getAttribute('aria-describedby')));
  assert.deepEqual([one.textContent, two.textContent], ['From 1 to 30.', 'From 2 to 300.']);
  sayWrong(b, null);
  assert.deepEqual([doc.body.children.length, a.getAttribute('aria-invalid')], [3, 'true']);
});
