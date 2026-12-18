/** Tests for the nested pillar rings and the readout traces. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { innerKeys, ringItem } from '../src/rings.js';
import { pushSample, sparkPath } from '../src/spark.js';

const coach = { mode: 'power', low: 200, high: 220, anchors: { hr: 190, power: 250 } };

test('the two non-lead pillars ride inside, cadence innermost', () => {
  assert.deepEqual(innerKeys('power'), ['hr', 'cadence']);
  assert.deepEqual(innerKeys('hr'), ['power', 'cadence']);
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

test('the sweep stripes pass once per pedal stroke and stand still when stopped', async () => {
  const { strideSec } = await import('../src/ring.js');
  assert.equal(strideSec(null), null);
  assert.equal(strideSec(12), null);
  assert.equal(strideSec(90), 0.667);
  assert.equal(strideSec(91), 0.667);
  assert.equal(strideSec(60), 1);
});
