/** "Why drink?" under the zone bars, drawn once a second: the fold is left alone while it says the same (src/trace.ts put, src/kit/open). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TraceView } from '../src/trace.ts';
import { madeUp } from '../tools/types/made-up.mts';

/** The panel as a browser would keep it: one drawing, and a fold that is a new one each time the whole is written. */
function panel() {
  const el = { whole: 0, drawing: '', fold: null, ownerDocument: { activeElement: null }, contains: () => false, querySelectorAll: (q) => (q.startsWith('details') && el.fold && (q === 'details' || el.fold.open) ? [el.fold] : []),
    querySelector: (q) => (q === 'svg' ? { set outerHTML(s) { el.drawing = s; } } : el.fold),
    set innerHTML(h) { el.whole += 1; el.drawing = h.split('</svg>')[0]; el.fold = h.includes('<details') ? { open: false, id: 'why', localName: 'details', dataset: {}, querySelector: () => null } : null; } };
  return el;
}
test('the fold stays the same one while its words do, and stands as it was left when the line comes and goes', () => {
  const el = panel(), v = new TraceView(madeUp(el)), put = (n, why) => v.put({ svg: `<svg>${n}</svg>`, html: `<svg>${n}</svg>${why ? `<details>${why}</details>` : ''}` });
  put(1, 'heat'); assert.equal(el.fold.open, false);
  const fold = el.fold; fold.open = true;
  put(2, 'heat'); assert.deepEqual([el.fold === fold, el.whole, el.drawing], [true, 1, '<svg>2</svg>']);
  put(3, 'thirst'); assert.deepEqual([el.whole, el.fold.open], [2, true], 'new words, still open');
  put(4, ''); assert.equal(el.fold, null);
  put(5, 'heat'); assert.equal(el.fold.open, true, 'back as it was left');
  el.fold.open = false; put(6, 'thirst'); assert.equal(el.fold.open, false);
});
