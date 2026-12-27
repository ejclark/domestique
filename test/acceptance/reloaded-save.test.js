/**
 * A ride saved after the page was closed on it (made-up rides, Dec 26). The rider's question: "is that the workout I rode?" Until then the
 * readings were all there, but the ride was filed as a free one: no workout, no intervals, nothing for the next run of it to race.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS } from '../../src/plan.js';
import { rideFromLog } from '../../src/ride-keep.js';
import { lastRunOf } from '../../src/last-time.js';

const RIDER = { ftp: 200, maxHr: 190, lthr: 173 };
const T0 = Date.UTC(2030, 0, 5, 15);
const { name, steps } = PLANS.vo2;
const watts = { warmup: 120, rest: 90, cooldown: 100 };
/** The log of a VO2 workout, ridden to second `into` of step `idx`: each interval 2 W under the one before. */
function log(idx, into, more = {}) {
  const samples = [];
  steps.slice(0, idx + 1).forEach((s, i) => {
    for (let n = 0; n < (i < idx ? s.sec : into); n++) samples.push({ t: T0 + samples.length * 1000, watts: s.kind === 'work' ? 232 - 2 * s.rep : watts[s.kind], hr: 150, rpm: 88, mph: 18, step: i });
  });
  const totals = { inBandMs: 600000, activeMs: 800000, belowMs: 100000, aboveMs: 100000, stops: 0, stoppedMs: 0 };
  const lap = (ms) => ({ ms, w: 150 * (ms / 1000), wn: ms / 1000, h: 0, hn: 0, maxW: 230, mi: 0 });
  return {
    startedAt: new Date(T0).toISOString(), open: true, samples, events: [], totals, speedEst: true, aim: { mode: 'power', low: 212, high: 240 },
    laps: { done: [{ n: 1, ms: 300000, watts: 150, hr: null, maxW: 230 }], raw: [lap(300000)], cur: lap(60000), from: 0 },
    place: { plan: 'vo2', band: [212, 240], own: null, idx, inStep: into * 1000, ms: steps.map((s) => s.sec * 1000), lift: steps.map(() => 0), done: false, level: 1, start: 1, strong: 0, vo2: 0 }, ...more,
  };
}
const third = steps.findIndex((s) => s.rep === 3 && s.kind === 'work');

test('is it the workout I rode, with the intervals I finished?', () => {
  const { sum, extra } = rideFromLog(log(third, 40), RIDER);
  assert.equal(sum.plan, name);
  assert.equal(sum.title, name);
  assert.deepEqual(sum.intervals, [230, 228], 'the third was cut off, so it has no average yet');
  assert.equal(sum.reps.length, 2);
  assert.equal(extra.inBand, 75);
  assert.equal(extra.totals.inBandMs, 600000);
  assert.equal(sum.laps.length, 2);
  assert.ok(Number(sum.miles) > 5);
  assert.equal(sum.speedEst, true, 'and it still says the speed was worked out from power');
});

test('can the next one race it?', () => {
  const { sum } = rideFromLog(log(third, 40), RIDER);
  assert.equal(lastRunOf({ plan: name, intervals: [235, 233] }, [{ at: T0, ...sum }]).avgDiff, 5);
});

test('ridden by heart rate, no bars against watts nobody asked for', () => {
  const { sum } = rideFromLog(log(third, 40, { aim: { mode: 'hr', low: 150, high: 170 } }), RIDER);
  assert.deepEqual([sum.plan, sum.reps.length], [name, 0]);
});

test('a free ride, a workout this app no longer has, and a log from before: saved as the free ride they always were', () => {
  for (const more of [{ place: null }, { place: { ...log(1, 5).place, plan: 'gone' } }, { place: undefined, laps: undefined, totals: undefined, speedEst: undefined, aim: undefined }]) {
    const { sum, extra } = rideFromLog(log(third, 40, more), RIDER);
    assert.deepEqual([sum.plan, sum.intervals, sum.reps], [null, [], []]);
    if (!more.speedEst && 'speedEst' in more) assert.deepEqual([sum.miles, extra.inBand, sum.laps], [null, null, []], 'nothing is made up');
  }
});
