/** Tests for the nested pillar rings and the readout traces. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { innerKey, ringItem, zoneArcs } from '../src/rings.js';
import { pushSample, sparkPath } from '../src/spark.js';

const coach = { mode: 'power', low: 200, high: 220, anchors: { hr: 190, power: 250 } };

test('the other pillar rides inside the lead', () => {
  assert.equal(innerKey('power'), 'hr');
  assert.equal(innerKey('hr'), 'power');
});

test('the inner ring lays out its zones along the sweep, end to end', () => {
  const hr = zoneArcs('hr', coach);
  assert.equal(hr.length, 5);
  assert.equal(hr[0].lo, 0);
  assert.equal(hr.at(-1).hi, 1);
  assert.ok(Math.abs(hr[1].lo - 0.2) < 1e-9); // 60% of max on a 50–100% scale
  const power = zoneArcs('power', coach);
  assert.equal(power[0].i, 0);
  assert.ok(power.every((a, i) => i === 0 || Math.abs(a.lo - power[i - 1].hi) < 1e-9));
});

test('an inner ring places the reading and lights the target on its scale', () => {
  const cad = ringItem('cadence', coach, 85, [80, 95]);
  assert.equal(cad.f, (85 - 50) / 70);
  assert.deepEqual(cad.band, [30 / 70, 45 / 70]);
  const hr = ringItem('hr', coach, 0, [80, 95]);
  assert.equal(hr.f, null);
  assert.equal(hr.band, null); // heart rate is not coached here
});

test('traces keep the last minute and break at gaps', () => {
  const buf = [];
  for (let i = 0; i < 70; i++) pushSample(buf, i);
  assert.equal(buf.length, 60);
  assert.equal(buf[0], 10);
  const { d, last } = sparkPath([100, null, 150], [100, 200], 3);
  assert.equal(d.split('M').length - 1, 2);
  assert.equal(last[0], 100);
});

test('the shaded area under a trace bridges gaps and closes on the floor', () => {
  const { area } = sparkPath([100, null, 150], [100, 200], 3);
  assert.equal(area.split('M').length - 1, 1, 'one shape, gap bridged');
  assert.match(area, /L100\.0 28L0\.0 28Z$/);
  assert.equal(sparkPath([null, null], [0, 1], 2).area, '');
});

test('the ring carries round scale figures, clear of its two ends', async () => {
  const { scaleTicks } = await import('../src/ring.js');
  // Power ring: 0 to 1.6 x FTP 200 is 0 to 320 W, figures every 100 W
  assert.deepEqual(scaleTicks(200, [0, 1.6]).map((t) => t.v), [100, 200, 300]);
  // Heart-rate ring: half of max 185 up to max, every 20 bpm
  assert.deepEqual(scaleTicks(185, [0.5, 1]).map((t) => t.v), [100, 120, 140, 160, 180]);
  assert.equal(scaleTicks(200, [0, 1.6])[1].f, 1);
  assert.deepEqual(scaleTicks(0, [0, 1]), []);
});

test('a pillar rail stacks the zones up the trace, and cadence shows its sweet spot', async () => {
  const { railBands } = await import('../src/zone-rail.js');
  const hr = railBands('hr', coach, [80, 95]);
  assert.equal(hr.length, 5);
  assert.ok(hr.every((b) => b.y1 < b.y0), 'each band runs upward');
  assert.ok(hr[1].y0 <= hr[0].y0 && hr.at(-1).y1 < hr[0].y1, 'higher zones sit higher');
  const cad = railBands('cadence', coach, [80, 95]);
  assert.equal(cad.length, 1);
  assert.equal(cad[0].color, null);
});

test('The inner ring carries its own scale on its upper part, like km/h inside mph', async () => {
  const { innerTicks } = await import('../src/rings.js');
  const hr = innerTicks('hr', { anchors: { hr: 190, power: 200 } });
  assert.deepEqual(hr.map((t) => t.v), [120, 140, 160]);
  assert.ok(hr.every((t) => Math.abs(t.a) <= 65), 'clear of the big number and the side readings');
  assert.deepEqual(innerTicks('power', { anchors: { hr: 190, power: 200 } }).map((t) => t.v), [150, 200]);
});
