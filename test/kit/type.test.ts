/** The kit's field (src/kit/type, ADR 0149): a name that stays, a fault said in words beside it, and no field written any other way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, fieldNode, copyBox, sayWrong } from '../../src/kit/type/field.ts';
import { boxes, byHand, pages, scripts } from './marks.ts';
import { FakeDoc } from './fake-doc.ts';

test('it writes its box with its words, and says which part it is', () => {
  assert.equal(field(['Athlete ID '], { id: 'a', placeholder: 'i1' }), '<label>Athlete ID <input id="a" type="text" placeholder="i1" data-part="atom.field"></label>');
  assert.equal(field(['<span>Day</span>'], { kind: 'date', name: 'd', value: 'a"b', row: { class: 'x' } }), '<label class="x"><span>Day</span><input type="date" name="d" value="a&quot;b" data-part="atom.field"></label>');
  assert.equal(field(null, { kind: 'long', rows: 2, named: 'Code', says: 'why' }), '<textarea rows="2" aria-describedby="why" aria-label="Code" data-part="atom.field"></textarea>');
  assert.equal(copyBox({ named: 'The list', id: 'raw', hidden: true }), '<textarea id="raw" readonly hidden aria-label="The list" data-part="atom.copybox"></textarea>');
});

test('as an element it is the same box', () => {
  const row = fieldNode(['Key'], { kind: 'password', name: 'k', spellcheck: 'false' }, new FakeDoc()), box = row.children.at(-1);
  assert.deepEqual([row.tag, row.textContent, box.type, box.getAttribute('name'), box.getAttribute('spellcheck'), box.dataset.part], ['label', 'Key', 'password', 'k', 'false', 'atom.field']);
});

test('a field nobody can name, or one that is another part, is refused', () => {
  const lies = { 'no words': [null, {}], 'only what goes as he types': [null, { placeholder: 'Name' }], 'empty words': [['<b></b>'], {}], 'a number': [['Age'], { kind: 'number' }], 'a tick': [['Yes'], { kind: 'checkbox' }], 'a type by hand': [['Age'], { type: 'number' }], 'wrong by hand': [['Age'], { 'aria-invalid': 'true' }], 'a name by hand': [['Age'], { 'aria-label': 'Height' }] };
  for (const [what, [words, is]] of Object.entries(lies)) assert.throws(() => field(words, is), /^Error: atom\.field: /, what);
  assert.throws(() => copyBox({}), /atom\.copybox: say its name/);
});

test('what is wrong is said under it and by the box itself, and goes when it is right', () => {
  const doc = new FakeDoc(), label = doc.createElement('label'), box = doc.createElement('input');
  box.id = 'k'; label.append('Key', box); doc.body.append(label);
  sayWrong(box, 'That is no key.'); sayWrong(box, 'Still no key.');
  const line = doc.getElementById('wrong-k');
  assert.deepEqual([doc.body.children.length, line.textContent, line.getAttribute('role'), box.getAttribute('aria-invalid'), box.getAttribute('aria-describedby')], [2, 'Still no key.', 'alert', 'true', 'wrong-k']);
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

const HOW = 'We have this box. Write it with the kit, src/kit/type/field.ts: field() or fieldNode() (a page\'s HTML holds what it writes), copyBox() for words to take out by hand.';
/** Boxes of their own that stay, how many in a file and why. None today. A file picker is the browser's own and has no part. */
const OWN: Loose = {};

test('no script writes a field of its own', () => {
  for (const [f, t] of scripts) assert.deepEqual(byHand(t).type.length, OWN[f]?.[0] ?? 0, `${f}: ${byHand(t).type.join('\n')}\n${HOW}`);
});
/** What is wrong with a page's fields: each is letter for letter what the kit writes from its values, and has a name. */
export function wrongFields(html) {
  return boxes(html).filter((b) => b.tag === 'textarea' || (b.tag === 'input' && !['number', 'range', 'checkbox', 'radio', 'file', 'hidden'].includes(b.is.type))).flatMap((b) => {
    const { type, 'data-part': part, 'aria-describedby': says, 'aria-label': named, 'aria-labelledby': by, readonly, ...is } = b.is;
    try {
      const right = part === 'atom.copybox' ? copyBox({ named, ...is }) : field(named || by ? null : b.label ? [b.label] : null, { kind: b.tag === 'textarea' ? 'long' : type, says, named, by, ...is }).replace(/^<label>[^<]*|<\/label>$/g, '');
      return right === b.whole ? [] : [`${b.whole}\n  write it as ${right}`];
    } catch (e) { return [`${b.whole}\n  ${e.message}`]; }
  });
}
test('no page writes a field of its own', () => assert.deepEqual(pages.flatMap(([f, t]) => wrongFields(t).map((w) => `${f}: ${w}`)), [], HOW));

test('planted, each is caught; what is another part or no box passes', () => {
  for (const js of ['`<input id="x">`', '"<input type=\\"text\\">"', "'<textarea></textarea>'", "document.createElement('input')", 'd.createElement("textarea")', "el('input', { placeholder: 'Name' })", "make(\n 'textarea', {})", 'h(`input`, { type: "date" })', 'n.contentEditable = true', '`<p contenteditable>`', "n.setAttribute('role', 'textbox')", "{ role: 'searchbox' }", "make('input', { type: 'password' })", '`<input type="${kind}">`', '`<input\n class="a"\n type="email">`']) assert.equal(byHand(js).type.length, 1, js);
  for (const js of ["box.addEventListener('input', go)", "e.target.closest('input')", "new Event('input')", "root.querySelectorAll('textarea')", '// <input id="x">', '/* make("input") */', '`<input type="file">`', "el('output')", "a.matches('input, select')", 'const input = 1', "dispatchEvent(new Event('input'))"]) assert.equal(byHand(js).type.length, 0, js);
  for (const html of ['<input>', '<label>Name <input type="text"></label>', '<input type="text" placeholder="Name" data-part="atom.field">', '<label><input type="text" data-part="atom.field"></label>', '<textarea data-part="atom.field"></textarea>', '<label>Key <input type="password" id="k" data-part="atom.field"></label>']) assert.equal(wrongFields(html).length, 1, html);
  for (const html of ['<label>Name <input id="n" type="text" data-part="atom.field"></label>', '<label>FTP <input type="number"></label>', '<!-- <input> -->', '<input type="file">']) assert.deepEqual(wrongFields(html), [], html);
});
