/** The phone's own notes: each handed to what decides which shows (src/kit/say/notes.ts), a button where a tap mends it, and taken back once all is well. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platformHealth } from '../src/platform-note.ts';
import { madeUp } from '../tools/types/made-up.mts';

/** Just enough of a page for them. */
function fakeDoc() {
  const el = (tag) => {
    const e = { tagName: tag.toUpperCase(), textContent: '', className: '', dataset: {}, children: [], attrs: {}, on: {},
      setAttribute: (k, v) => { e.attrs[k] = v; if (k.startsWith('data-')) e.dataset[k.slice(5)] = v; }, addEventListener: (k, fn) => (e.on[k] = fn), replaceChildren: (...c) => (e.children = c), append: (...c) => e.children.push(...c) };
    return e;
  };
  return { createElement: el };
}

test('each trouble is a note of its own, a button where a tap mends it; both sensors are one note, and a note is taken back when it is over', () => {
  const restore = globalThis.document;
  globalThis.document = madeUp(fakeDoc());
  try {
    const taps = [], up: Loose = {}, box = document.createElement('div');
    let riding = true;
    const h = platformHealth({ isRiding: () => riding, onTap: (a) => taps.push(a), box, notes: { set: (k, n) => { if (n) up[k] = n; else delete up[k]; } } });
    const say = () => Object.fromEntries(Object.entries(up).map(([k, n]) => [k, n.children.map((c) => `${c.tagName}: ${c.textContent}`)]));
    h.set('voice', 'failed');
    assert.deepEqual(say(), { voice: ['BUTTON: Voice is off: tap to retry'] });
    up.voice.children[0].on.click();
    assert.deepEqual(taps, ['voice']);
    h.set('wake', 'unsupported'); h.set('sensors', ['hr', 'power']);
    assert.deepEqual(say(), { voice: ['BUTTON: Voice is off: tap to retry'], wake: ['P: Screen may sleep: turn off auto-lock in phone Settings'], sensors: ['BUTTON: Heart rate strap: tap to connect', 'BUTTON: Power pedals: tap to connect'] });
    assert.deepEqual(up.sensors.children.map((c) => c.dataset.note), ['hr', 'power']);
    up.sensors.children[1].on.click();
    assert.deepEqual(taps, ['voice', 'power']);
    h.set('voice', 'ok'); riding = false; h.set('wake', null);
    assert.deepEqual(say(), {});
    assert.equal(box.children.length, 3, 'the same three are used again');
  } finally { globalThis.document = restore; }
});
