// Overview, Power and Heart rate in the app (Eric, Dec 22: "a good foundation to build from ... I would like to see
// these views kind of integrated"), beside Bars, which stays the default. Rider's questions and answer keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS } from '../../src/views.js';
import { CHARTERS } from '../../src/view-charters.js';
import { aimsFor, feed, CLUSTER_VIEWS } from '../../src/cluster-views.js';
import { powerCluster } from '../../src/clusters.js';

const anchors = { power: 200, hr: 190 };

test('Q: Can I swipe to Overview, Power and Heart rate right after Bars, and is Bars still first?', () => {
  assert.equal(VIEWS[0], 'focus');
  assert.deepEqual(VIEWS.slice(1, 4), ['overview', 'pwr', 'heart']);
  for (const [id, name] of Object.entries(CLUSTER_VIEWS)) {
    assert.equal(CHARTERS[id].pill, name);
    assert.ok(CHARTERS[id].focus, `${id} is one screen`);
  }
  // nothing was taken away: the older views are all still there
  for (const v of ['dial', 'lap', 'power', 'all', 'data', 'lab']) assert.ok(VIEWS.includes(v), v);
});

test('Q: Which zone should I be in? The workout step says; a free ride shows none', () => {
  assert.deepEqual(aimsFor(null, 'power', anchors), [-1, -1]);
  // 106-120% of FTP is Z5 VO2 max; coached by power, heart rate gets no aim of its own
  assert.deepEqual(aimsFor({ kind: 'work', target: [1.06, 1.2] }, 'power', anchors), [4, -1]);
  // coached by heart rate, the heart cluster gets the step's heart zone and power none
  const [p, h] = aimsFor({ kind: 'rest' }, 'hr', anchors);
  assert.equal(p, -1);
  assert.ok(h >= 0 && h <= 1, `rest asks for an easy heart zone, got Z${h + 1}`);
});

test('Q: Do the number, the lit zone and the marker agree? One source for all three', () => {
  let r;
  for (let s = 1; s <= 30; s++) r = feed({ watts: s < 20 ? 150 : 290, hr: 150, rpm: 90, mph: 20 }, s * 1000, anchors);
  const m = powerCluster(r);
  assert.equal(m.value, m.smooth);
  assert.equal(m.pct, Math.round((m.value / 200) * 100));
  assert.ok(m.zoneFrac >= 0 && m.zoneFrac <= 1);
});

test('Q: A paused or new ride: does the record follow the ride clock, not wall time?', () => {
  const a = feed({ watts: 200, hr: 140, rpm: 90, mph: 20 }, 600000, { power: 210, hr: 190 });
  const sec = a.sec;
  assert.equal(feed({ watts: 200, hr: 140, rpm: 90, mph: 20 }, 600000, { power: 210, hr: 190 }).sec, sec, 'same second, no new reading');
  const b = feed({ watts: 200, hr: 140, rpm: 90, mph: 20 }, 3000, { power: 210, hr: 190 });
  assert.notEqual(a, b, 'a clock that went back starts a new record');
});
