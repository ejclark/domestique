/** The kit's pick (src/kit/pick, ADR 0149): the browser's own radio and checkbox under any face, one way to say what is picked. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseNode, enterPicks, group, optionNodes, options } from '../../src/kit/pick/pick.ts';
import { FakeDoc } from './fake-doc.ts';
import { madeUp } from '../../tools/types/made-up.mts';

test('one of a few, and some of them, are written from what is picked now', () => {
  assert.equal(options({ name: 'by', now: 'b' }, [{ value: 'a', words: 'A', id: 'x' }, { value: 'b', words: '<b>B</b>', class: 'card', named: 'B, the big one' }]),
    '<label class="opt"><input id="x" type="radio" name="by" value="a" data-part="atom.pick">A</label><label class="opt card"><input type="radio" name="by" value="b" checked aria-label="B, the big one" data-part="atom.pick"><b>B</b></label>');
  assert.equal(options({ name: 'day', many: true, now: [1] }, [{ value: 0, words: 'Mo' }, { value: 1, words: 'Tu' }]).match(/type="checkbox"/g).length, 2);
  const [a, b] = optionNodes({ name: 'n', now: 2 }, [{ value: 1, words: '1' }, { value: 2, words: '2' }], madeUp(new FakeDoc()));
  assert.deepEqual([a.children[0].checked, b.children[0].checked, b.textContent], [false, true, '2']);
  for (const now of [0, false, '']) assert.match(options({ name: 'n', now }, [{ value: now, words: 'None' }]), / checked /, 'nought, no and nothing can be picked');
  assert.doesNotMatch(options({ name: 'n' }, [{ value: 'null', words: 'None' }]), / checked/);
});
test('a list is the browser\'s own, and what it holds now is on it', () => {
  const doc = new FakeDoc(), by = chooseNode(['By '], [{ value: 'hr', words: 'heart rate' }, { value: 'w', words: 'power' }], { id: 'm', now: 'w' }, madeUp(doc)).children[0];
  assert.deepEqual([by.getAttribute('data-part'), by.children.map((o) => [o.value, o.textContent, o.selected])], ['atom.pick', [['hr', 'heart rate', false], ['w', 'power', true]]]);
  assert.equal(chooseNode(null, [{ value: 1, words: '1' }], { named: 'How many' }, madeUp(doc)).getAttribute('aria-label'), 'How many');
  assert.throws(() => chooseNode(['By'], [{ value: 1, words: '1' }], { now: 2 }, madeUp(doc)), /2 isn't on its list/);
  assert.throws(() => chooseNode(null, [{ value: 1, words: '1' }], {}, madeUp(doc)), /say its name/);
});
test('a lie, or a group nobody can name, is refused', () => {
  const one = [{ value: 1, words: 'One' }];
  for (const [what, go] of Object.entries({ 'no group': () => options({}, one), 'two picked where one can be': () => options({ name: 'n', now: [1] }, one), 'one value where some can be': () => options({ name: 'n', many: true, now: 1 }, one), 'the same twice': () => options({ name: 'n', now: 1 }, [...one, ...one]),
    'picked by hand': () => options({ name: 'n' }, [{ value: 1, words: 'One', checked: true }]), 'pressed beside it': () => options({ name: 'n' }, [{ value: 1, words: 'One', 'aria-pressed': 'true' }]), 'no words': () => options({ name: 'n' }, [{ value: 1, words: '<svg></svg>' }]), 'nothing asked': () => group({}) })) assert.throws(go, /^Error: atom\.pick: /, what);
});
test('Enter picks, once a press; on anything else it does what it did', () => {
  let go, did = 0; enterPicks(madeUp({ addEventListener: (_, f) => { go = f; } }));
  const at = (ours) => ({ matches: () => ours, click: () => { did += 1; } }), key = (o) => { let kept = true; go({ key: 'Enter', preventDefault: () => { kept = false; }, ...o }); return kept; };
  assert.deepEqual([key({ target: at(true) }), key({ target: at(true), repeat: true }), key({ target: at(false) }), key({ key: 'a', target: at(true) }), did], [false, false, true, true, 1]);
});
