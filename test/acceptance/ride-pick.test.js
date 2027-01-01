/**
 * What should I ride today? One answer (ADR 0150). Today said "Easy ride or rest" while the ride under it was 5 x 3 min of VO2, and the
 * ride page opened on the same hard ride. Every night, heart rate and ride in here is made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { holdPick, keepNights, newPick, pickRide, ridePick, takeNew, takePick } from '../../src/ride-pick.js';
import { dayCall } from '../../src/readiness.js';
import { localDay } from '../../src/day.js';
import { PLANS } from '../../src/plan.js';
import { cardFeel } from '../../src/start-steps.js';
import { K } from '../../src/saved-keys.js';
import { memoryStorage } from '../../src/strength/store.js';
import { readDay } from '../../src/today/main.js';
import { dayOf } from '../../src/today/day.js';
import { drawDay, drawOne } from '../../src/today/draw.js';
import { SYSTEMS } from '../../src/today/systems.js';

const now = new Date(2027, 0, 6, 7).getTime(); // a Wednesday, 7 in the morning
const before = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return localDay(d.getTime()); };
const nights = ({ hrv = 57, slept = 7.5 }                                   = {}) => Array.from({ length: 60 }, (_, n) => ({ day: before(n), hrv: n < 7 ? hrv : 55 + (n % 5), rhr: 50, sleepSecs: (n ? 7.5 : slept) * 3600, sleepScore: 80 })).reverse();
const LOW = nights({ hrv: 32 }), SHORT = nights({ slept: 5 }), FINE = nights();
const phone = (o) => { const s = memoryStorage(); for (const [k, v] of Object.entries(o)) s.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return s; };
const week = { set: true, ride: { days: [2], at: '07:00' }, lift: { days: [], at: '' }, work: { days: [] } };
const today = (kept, wellness) => { const ctx = readDay({ storage: phone({ [K.week]: week, ...kept }), rides: [], wellness, nowMs: now }); const day = dayOf(ctx, SYSTEMS); return { ctx, day, ride: day.items.find((x) => x.id === 'ride') }; };

test('a low week: the ride under "Easy ride or rest" is an easy one, says why, and the hard one is one press away', () => {
  const { ctx, day, ride } = today({ [K.plan]: 'vo2' }, LOW);
  assert.equal(day.items[0].sub, 'Easy ride or rest');
  assert.equal(ride.sub, '30 min recovery spin: your HRV is low');
  assert.equal(ride.min, 30);
  assert.deepEqual(ride.other, { label: 'Ride 5 × 3 min VO2 instead', href: 'ride.html?pick=vo2' });
  for (const html of [drawDay(day, { now: ctx.now, date: '', set: true, tomorrow: [] }), drawOne(day, 'ride', { now: ctx.now })]) {
    assert.match(html, /30 min recovery spin: your HRV is low/);
    assert.match(html, /<a class="td-other" href="ride\.html\?pick=vo2">Ride 5 × 3 min VO2 instead<\/a>/);
    assert.equal(html.match(/class="td-go"/g).length, 1, 'one filled button');
  }
});

test('short sleep: no hard intervals, as the recovery page says, and the reason is the sleep', () => {
  const { ride } = today({ [K.plan]: 'threshold' }, SHORT);
  assert.equal(ride.sub, '20 min tempo: you slept short');
  assert.equal(ride.other.label, 'Ride 3 × 8 min threshold instead');
});

test('the ride never asks for more than the day allows, for every workout and every kind of night', () => {
  const ok = { easy: ['easy', 'one steady effort'], moderate: ['easy', 'moderate', 'one steady effort'] };
  for (const [name, days] of Object.entries({ LOW, SHORT, FINE, none: [], few: FINE.slice(-5) })) {
    const call = dayCall(days, now)?.call;
    for (const picked of Object.keys(PLANS)) {
      const r = ridePick(phone({ [K.plan]: picked }), { wellness: days, now });
      if (ok[call]) assert.ok(ok[call].includes(cardFeel(PLANS[r.key])), `${name}, ${picked}: ${r.key}`);
      else assert.equal(r.key, picked, `${name}: nothing says otherwise, so the pick stands`);
      assert.equal(r.picked, picked, 'what was picked is never written over');
      assert.equal(Boolean(r.why), r.key !== picked, `${name}, ${picked}`);
      if (ok[call]?.includes(cardFeel(PLANS[picked]))) assert.equal(r.key, picked, 'a ride that fits the day stays');
    }
  }
});

test('the hard ride picked today stands today, on both pages, and tomorrow the nights are asked again', () => {
  const s = phone({ [K.plan]: 'vo2' });
  pickRide(s, 'vo2', now);
  assert.deepEqual(ridePick(s, { wellness: LOW, now: now + 15 * 3600000 }), { key: 'vo2', picked: 'vo2', why: '' });
  const ride = today({ [K.plan]: 'vo2', [K.planAt]: String(now) }, LOW).ride;
  assert.equal(ride.sub, '5 × 3 min VO2');
  assert.equal(ride.other, null);
  const tomorrow = new Date(2027, 0, 7, 0, 30).getTime();
  assert.equal(ridePick(s, { wellness: LOW, now: tomorrow }).key, 'recovery');
});

test('the way in from Today picks that ride once; a word it does not know picks nothing', () => {
  const s = phone({ [K.plan]: 'steady' });
  assert.equal(takePick(s, '?pick=vo2&from=today', now), '?from=today');
  assert.deepEqual([s.getItem(K.plan), s.getItem(K.planAt)], ['vo2', String(now)]);
  for (const q of ['', '?pick=nope', '?pick=constructor', '?from=tour']) { const t = phone({ [K.plan]: 'tempo' }); takePick(t, q, now); assert.deepEqual([t.getItem(K.plan), t.getItem(K.planAt)], ['tempo', null], q); }
});

test('with nothing handed to it, the nights are the ones this phone last read', () => {
  const s = phone({ [K.plan]: 'vo2', [K.icuLast]: { read: { ok: false }, good: { wellness: LOW } } });
  assert.equal(ridePick(s, { now }).key, 'recovery');
  for (const broken of ['{', 'null', '[]']) { s.setItem(K.icuLast, broken); assert.equal(ridePick(s, { now }).key, 'vo2'); }
});

test('the ride on the ride page stays when last night comes in; the other one is offered, and a press takes it', () => {
  const s = phone({ [K.plan]: 'vo2', [K.icuLast]: { good: { wellness: FINE } } });
  holdPick(s, now);
  assert.equal(newPick(s, now), null, 'nothing new, nothing offered');
  s.setItem(K.icuLast, JSON.stringify({ good: { wellness: LOW } }));
  assert.equal(ridePick(s).key, 'vo2', 'it stays');
  assert.deepEqual(newPick(s, now), { key: 'recovery', picked: 'vo2', why: 'your HRV is low' });
  assert.equal(ridePick(s, { wellness: LOW, now }).key, 'recovery', 'a page that hands its own nights is asked anew');
  takeNew(s, now);
  assert.deepEqual([ridePick(s), newPick(s, now), s.getItem(K.plan)], [{ key: 'recovery', picked: 'vo2', why: 'your HRV is low' }, null, 'vo2'], 'taken, and his own pick is kept');
  s.setItem(K.icuLast, JSON.stringify({ good: { wellness: FINE } }));
  assert.equal(ridePick(s).key, 'recovery');
  assert.deepEqual(newPick(s, now), { key: 'vo2', picked: 'vo2', why: 'your sleep and HRV allow it' }, 'the other way round too');
  pickRide(s, 'tempo', now);
  assert.deepEqual([ridePick(s).key, newPick(s, now)], ['tempo', null], 'his own press ends it');
});

test('what Today read last night is what the ride page opens on, and nothing else of the last read is lost', () => {
  const s = phone({ [K.plan]: 'vo2', [K.icuLast]: { read: { ok: true }, good: { ftp: 200, wellness: FINE } } });
  keepNights(s, LOW);
  assert.equal(holdPick(s, now).key, 'recovery');
  assert.equal(JSON.parse(s.getItem(K.icuLast)).good.ftp, 200);
  for (const before of [null, '{', 'null']) { const t = phone({ [K.plan]: 'vo2', ...(before && { [K.icuLast]: before }) }); keepNights(t, LOW); assert.equal(holdPick(t, now).key, 'recovery', String(before)); }
});

test('pressing the easier ride that already stands there keeps the hard one for a better day', () => {
  const s = phone({ [K.plan]: 'vo2', [K.icuLast]: { good: { wellness: LOW } } });
  holdPick(s, now);
  pickRide(s, 'recovery', now);
  assert.deepEqual([s.getItem(K.plan), ridePick(s).picked], ['vo2', 'vo2']);
  pickRide(s, 'vo2', now);
  assert.equal(ridePick(s).key, 'vo2', 'the hard one is still his to press');
});
