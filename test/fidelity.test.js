// Fidelity gate (tools/fidelity/run.mjs): each live view drawn at its sketch's moment must match the sketch
// (Eric, Dec 21: "end results must be high fidelity"). Runs in npm test whenever Chrome is on the machine (CI has
// it), so a drift from the sketch fails the deploy; without Chrome it skips with a reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, fidelity, GATE } from '../tools/fidelity/run.mjs';
import { decodePng, encodePng } from '../tools/fidelity/png.mjs';
import { findChrome } from '../tools/e2e/run.mjs';

const pic = (w, h, fn) => ({ width: w, height: h, data: Uint8Array.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : fn(Math.floor(i / 4) % w, Math.floor(i / 4 / w), i % 4))) });

test('the same picture scores 1 and 0% off; a moved block scores lower and names where', () => {
  const a = pic(64, 64, (x, y) => (x > 16 && x < 40 && y > 16 && y < 40 ? 220 : 10));
  const same = compare(a, a);
  assert.equal(same.ssim, 1);
  assert.equal(same.diff, 0);
  const b = pic(64, 64, (x, y) => (x > 24 && x < 48 && y > 16 && y < 40 ? 220 : 10));
  const moved = compare(a, b);
  assert.ok(moved.ssim < GATE.ssim && moved.diff > GATE.diff);
  assert.ok(moved.rows.length > 0);
});

test('a PNG written and read back is the same picture', () => {
  const a = pic(23, 9, (x, y, c) => (x * 11 + y * 7 + c * 50) % 256);
  const back = decodePng(encodePng(a));
  assert.deepEqual([back.width, back.height], [23, 9]);
  assert.deepEqual(Buffer.from(back.data), Buffer.from(a.data));
});

test('every live view matches its sketch at the sketch moment', { skip: findChrome() ? false : 'no Chrome on this machine' }, async () => {
  const r = await fidelity();
  for (const x of r.results) assert.ok(x.pass, `${x.sketch}: ssim ${x.ssim} (gate ${GATE.ssim}), ${x.diff * 100}% off (gate ${GATE.diff * 100}%), most off at sketch y ${x.worstRows.map((w) => w.y).join(', ')}${x.screen ? `; on the phone ssim ${x.screen.ssim} (gate ${GATE.screen}), top ${x.screen.place.top}, ${x.screen.place.width} x ${x.screen.place.height}, most off at y ${x.screen.worstRows.map((w) => w.y).join(', ')}` : ''}`);
  assert.ok(r.results.length >= 2);
});
