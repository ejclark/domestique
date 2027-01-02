/** The kit's number (src/kit/number, ADR 0149): limits that are said, a number that can't be is never kept. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepNumbers, number, possible } from '../../src/kit/number/number.ts';
import { FakeDoc } from './fake-doc.ts';
import { madeUp } from '../../tools/types/made-up.mts';

test('it writes its limits, its step and its unit, and may be empty only where that is said', () => {
  assert.equal(number(['FTP ', ' watts'], { id: 'ftp', min: 60, max: 600 }), '<label>FTP <input id="ftp" type="number" min="60" max="600" required data-part="atom.number"> watts</label>');
  assert.equal(number(null, { min: 0, max: 60, step: 0.1, empty: 'ok', named: 'Speed', says: 'why', value: 3 }), '<input type="number" min="0" max="60" step="0.1" aria-describedby="why" value="3" aria-label="Speed" data-part="atom.number">');
  for (const [words, is] of [[['FTP'], {}], [['FTP'], { min: 5 }], [['FTP'], { min: 5, max: 5 }], [null, { min: 1, max: 2 }], [['FTP'], { min: 1, max: 2, type: 'text' }]] as [string[]|null, Parameters<typeof number>[1]][]) assert.throws(() => number(words, is), /^Error: atom\.number: /);
});

test('a number that can\'t be is not kept: outside the old one stays, between two steps it goes to the nearest', () => {
  const ftp = { min: 60, max: 600, had: '200' }, weights = { min: 5, max: 52.5, step: 2.5 };
  for (const [typed, o, want] of [['60', ftp, { value: '60' }], ['600', ftp, { value: '600' }], ['59', ftp, { no: 'From 60 to 600. Back to 200.' }], ['601', ftp, { no: 'From 60 to 600. Back to 200.' }], ['', ftp, { no: 'From 60 to 600. Back to 200.' }], ['x', { min: 1, max: 9 }, { no: 'From 1 to 9.' }],
    ['', { min: 80, max: 220, empty: true }, { value: '' }], ['41', weights, { value: '40' }], ['41.5', weights, { value: '42.5' }], ['52.5', weights, { value: '52.5' }], ['180.25', { min: 30, max: 550, step: 0.1 }, { value: '180.3' }], ['0.3', { min: 0.25, max: 9, step: 'any' }, { value: '0.3' }], ['9', { min: 0, max: 10, step: 4 }, { value: '8' }], ['10', { min: 0, max: 10, step: 4 }, { value: '8' }]] as const) assert.deepEqual(possible(typed, o), want, `${typed} in ${JSON.stringify(o)}`);
});

test('on the page: the old number comes back with the words beside it, and nobody hears of a change that wasn\'t one', () => {
  const doc = new FakeDoc(), label = doc.createElement('label'), box = doc.createElement('input');
  box.id = 'ftp'; box.setAttribute('data-part', 'atom.number'); label.append('FTP ', box);
  Object.assign(box, { min: '60', max: '600', step: '', required: true, defaultValue: '' });
  doc.body.append(label); keepNumbers(madeUp(doc));
  const type = (v, bad = false) => { box.value = v; box.validity = { badInput: bad }; let heard = true; doc.on.change[0]({ target: box, stopImmediatePropagation: () => { heard = false; } }); return heard; };
  box.value = '200'; doc.on.focusin[0]({ target: box });
  assert.deepEqual([type('9999'), box.value, doc.getElementById('wrong-ftp').textContent], [false, '200', 'From 60 to 600. Back to 200.']);
  assert.deepEqual([type('', true), box.value], [false, '200']);
  assert.deepEqual([type('250.4'), box.value, doc.getElementById('wrong-ftp')], [true, '250', null]);
  doc.on.change[0]({ target: { dataset: {}, value: 'x' } });
});
