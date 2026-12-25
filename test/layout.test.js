// Layout check (tools/layout/check.mjs): on a Pixel 6 with Chrome's bars, no view clips or overlaps text, and a
// focus view fits one screen (coordinator review, Dec 22: "bpm" ran off the edge, "rpm" across the divider).
// Runs whenever Chrome is on the machine (CI has it); without Chrome it skips with a reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../tools/layout/check.mjs';
import { findChrome } from '../tools/e2e/run.mjs';

const skip = findChrome() ? false : 'no Chrome on this machine';

test('the check catches clipped, overlapping and crossed text', { skip }, async () => {
  const r = await layout({ pages: ['test/fixtures/layout/bad.html'] });
  const kinds = new Set(r.results[0].problems.map((q) => q.kind));
  for (const k of ['clipped', 'overlap', 'crossed', 'off centre']) assert.ok(kinds.has(k), `${k} missed: ${JSON.stringify(r.results[0].problems)}`);
  // text cut by a scroller round the drawing, inside both the drawing and the window (lesson 112)
  assert.ok(r.results[0].problems.some((q) => q.kind === 'clipped' && q.text === 'cut 183'), 'cut by its scroller');
});

test('every cluster view, open and folded, at four moments: no clipped or overlapping text, no scroll', { skip }, async () => {
  const r = await layout();
  for (const x of r.results) assert.deepEqual(x.problems, [], x.page);
});
