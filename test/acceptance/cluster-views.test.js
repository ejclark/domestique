// Overview, Power and Heart rate in the app (Eric, Dec 22: "a good foundation to build from ... I would like to see
// these views kind of integrated"), beside Bars, which stays the default. Rider's questions and answer keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS, firstView, lineOf } from '../../src/views.js';
import { CHARTERS } from '../../src/view-charters.js';
import { asksFor, stepFacts, feed, CLUSTER_VIEWS } from '../../src/cluster-views.js';
import { powerCluster } from '../../src/clusters.js';
import { PLANS, Plan } from '../../src/plan.js';

const anchors = { power: 200, hr: 190 };

test('Q: Does a ride open on Overview, with Power and Heart rate a swipe on?', () => {
  assert.deepEqual(lineOf('overview').slice(0, 3), ['overview', 'pwr', 'heart']);
  for (const [id, name] of Object.entries(CLUSTER_VIEWS)) {
    assert.equal(CHARTERS[id].pill, name);
    assert.ok(CHARTERS[id].focus, `${id} is one screen`);
  }
  // nothing was taken away: the older views are all still there, to add from the Lab stop
  for (const v of ['focus', 'dial', 'lap', 'power', 'all', 'data', 'lab']) assert.ok(VIEWS.includes(v), v);
});

test('Q: My phone was on Bars from before: does it move to Overview once, and keep Bars if I go back to it?', () => {
  const phone = (kept) => ({ kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
  assert.equal(firstView(phone({})), 'overview');
  const mine = phone({ 'ride-coach:view': 'focus' });
  assert.equal(firstView(mine), 'overview');
  assert.equal(firstView(mine), 'focus', 'Bars picked after that is a choice, and stays');
  assert.equal(firstView(phone({ 'ride-coach:view': 'heart' })), 'heart', 'any other view they chose is kept');
});

test('Q: What should I chase? The band the coach asks for, on the number it coaches and only there', () => {
  const work = { kind: 'work', target: [1.06, 1.2] };
  assert.deepEqual(asksFor({ band: [212, 240], mode: 'power', step: work }), { power: { lo: 212, hi: 240 }, hr: null, hard: true });
  // a nudge moves the coach's band, and with it the screen
  assert.equal(asksFor({ band: [214, 242], mode: 'power', step: work }).power.lo, 214);
  // coached by heart rate, power has no target of its own, even when the step also names watts
  assert.deepEqual(asksFor({ band: [123, 149], mode: 'hr', step: { kind: 'work', target: [0.6, 0.72] } }), { power: null, hr: { lo: 123, hi: 149 }, hard: false });
  // a rest is a ceiling: easier is fine
  assert.deepEqual(asksFor({ band: [80, 110], mode: 'power', step: { kind: 'rest' } }).power, { lo: 0, hi: 110 });
  // no band (the coach is easing you down from a hot heart): no verdict to argue with it
  assert.equal(asksFor({ band: null, mode: 'power', step: work }).power, null);
});

test('Q: How long is left and what comes next, at any step? A free ride shows neither', () => {
  const plan = new Plan(PLANS.vo2.steps);
  plan.tick(600000, true);
  plan.tick(90000, true);
  assert.deepEqual(stepFacts(plan), { leftMs: 90000, ms: 180000, name: 'Interval 1 of 5', next: { name: 'rest', ms: 180000 } });
  plan.tick(90000, true);
  assert.deepEqual(stepFacts(plan).next, { name: 'interval 2', ms: 180000 });
  assert.equal(stepFacts(plan, 'power', 200).next.target, '212\u2013240 W');
  assert.equal(stepFacts(null), null);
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
