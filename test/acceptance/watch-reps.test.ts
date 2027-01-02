/**
 * Reps from the watch (ADR 0042): the questions a lifter asks when a Garmin counts and the gym buddy names the lifts.
 * Every activity here is made up (test/strength/watch-fit.ts); no test calls intervals.icu.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym, WORKOUT } from '../strength/buddy-gym.ts';
import { fitBuffer, gzBuffer } from '../strength/watch-fit.ts';
import { parseFit } from '../../src/fit.ts';
import { Buddy } from '../../src/strength/buddy.ts';
import { matchSets, matchText, lookText, NEAR } from '../../src/strength/watch-match.ts';
import { findActivity, readWatch, setsInFile } from '../../src/strength/watch-icu.ts';
import { pendingFrom, saveReps } from '../../src/strength/watch-save.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { nextForWorkout, liftUpdates } from '../../src/strength/progression.ts';
import { summarize } from '../../src/strength/summary.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const START = Date.parse('2026-12-21T13:30:00Z');
const MIN = 60000;
/** Four working sets, three minutes apart, each ending on the minute. */
const log = (reps = [12, 12, 12, 12]) => reps.map((r, i) => ({ kind: 'work', ex: i < 2 ? 'goblet-squat' : 'db-bench', name: i < 2 ? 'Goblet squat' : 'Dumbbell bench press', load: i < 2 ? 'one' : 'each', set: (i % 2) + 1, of: 2, reps: r, weight: 25, rir: null, t: START + (3 * i + 1) * MIN }));
/** What the watch saw of set i. */
const seen = (i, reps, { late = 0, sec = 40 }: { late?: number; sec?: number } = {}) => ({ start: START + (3 * i + 1) * MIN - sec * 1000 + late * 1000, sec, reps });
const looks = (m) => m.rows.map((r) => r.look);

test('Q: Does it remind me to start the watch, first thing and in one line? Only when I use one', async () => {
  const g = gym();
  await g.wait(2);
  assert.doesNotMatch(g.all(), /watch/i);
  const said = [];
  const b = new Buddy({ ...g.b, preflight: 'Start Strength on your watch.', voice: { say: (t) => said.push(t), cut() {}, active: () => false } });
  b.intro();
  b.tick();
  assert.match(said[0], /^Start Strength on your watch\. First up.*Say ready\.$/);
});

test('Q: Can it read what my watch wrote? Sets, start, length and reps; rests and missing counts too', async () => {
  const sets = [seen(0, 10), { ...seen(1, null), rest: true }, seen(2, null), seen(3, 9, { sec: 38.5 })];
  const want = [sets[0], { ...sets[2] }, { ...sets[3], start: Math.round(sets[3].start / 1000) * 1000 }];
  assert.deepEqual(parseFit(fitBuffer(sets)).sets, want);
  assert.deepEqual(await setsInFile(gzBuffer(sets)), want, 'as intervals.icu sends it');
  assert.equal(await setsInFile(new ArrayBuffer(40)), null);
  assert.equal(await setsInFile(new ArrayBuffer(0)), null);
});

test('Q: Does each count land on the right lift, even when I say done late or the watch closes the set after me?', () => {
  const m = matchSets(log(), [seen(0, 12, { late: -25 }), seen(1, 11, { late: 15 }), seen(2, 10), seen(3, 12)], START);
  assert.deepEqual(m.rows.map((r) => [r.ex, r.set, r.watch, r.reps]), [['goblet-squat', 1, 12, 12], ['goblet-squat', 2, 11, 11], ['db-bench', 1, 10, 10], ['db-bench', 2, 12, 12]]);
  assert.deepEqual(looks(m), [null, null, null, null]);
  assert.match(matchText(m).title, /counted 4 of 4 sets/);
});

test('Q: The watch missed a set, or counted something odd. Do I see it, and is my number kept until I say?', () => {
  const m = matchSets(log(), [seen(0, 12), seen(1, 12 - NEAR - 1), seen(3, 12 - NEAR)], START);
  assert.deepEqual(looks(m), [null, 'far', 'missed', null]);
  assert.deepEqual(m.rows.map((r) => r.reps), [12, 12, 12, 10]);
  assert.equal(lookText(m.rows[1]), 'The watch counted 9. Planned 12.');
  assert.equal(lookText(m.rows[2]), 'The watch missed it. Planned 12.');
  assert.match(matchText(m).sub, /^2 sets to check, then save\.$/);
});

test('Q: One set shows up as two, or I moved the bench with the watch on. Is anything quietly added?', () => {
  const split = matchSets(log(), [{ start: START + 10000, sec: 15, reps: 7 }, { start: START + 32000, sec: 14, reps: 5 }, seen(1, 12), seen(2, 12), seen(3, 12)], START);
  assert.deepEqual(looks(split), [null, null, null, null], 'the pieces add up to the plan');
  const odd = matchSets(log(), [{ start: START + 10000, sec: 15, reps: 7 }, { start: START + 32000, sec: 14, reps: 4 }, seen(1, 12), seen(2, 12), seen(3, 12), seen(5, 6), { ...seen(0, 4), start: START - 5 * MIN }], START);
  assert.equal(odd.rows[0].look, 'split');
  assert.equal(odd.rows[0].reps, 12);
  assert.equal(odd.extra, 2);
  assert.match(matchText(odd).sub, /2 sets outside your workout, left out/);
});

test('Q: I told the buddy nine. Does the watch overrule me? Never', () => {
  const rows = log();
  Object.assign(rows[0], { reps: 9, toldReps: true });
  Object.assign(rows[1], { reps: 9, toldReps: true });
  const m = matchSets(rows, [seen(0, 11), seen(2, 12), seen(3, 12)], START);
  assert.deepEqual(looks(m), ['told', null, null, null], 'and a set I gave a number for is not a miss');
  assert.equal(m.rows[0].reps, 9);
  assert.equal(lookText(m.rows[0]), 'You said 9, the watch counted 11.');
});

test('Q: One side at a time: the watch counts both arms or one, and I log reps per side', () => {
  const rows = log([10, 10]).map((r) => ({ ...r, ex: 'row', name: 'One-arm dumbbell row' }));
  assert.deepEqual(matchSets(rows, [seen(0, 20), seen(1, 10)], START).rows.map((r) => r.reps), [10, 10]);
  assert.equal(matchSets(log([10]), [seen(0, 20)], START).rows[0].look, 'far', 'a two-hand lift is never halved');
});

test('Q: Warm-ups count on the watch too. Are they kept out of my working sets?', () => {
  const rows = [{ ...log()[0], kind: 'warmup' }, ...log().slice(1)];
  const m = matchSets(rows, [seen(0, 5), seen(1, 12), seen(2, 12), seen(3, 12)], START);
  assert.deepEqual([m.rows.length, m.rows[0].i, m.extra], [3, 1, 0]);
});

const act = (more?) => ({ id: 'i1', type: 'Workout', source: 'GARMIN_CONNECT', start_date: '2026-12-21T13:28:00Z', elapsed_time: 1800, ...more });
const workout = { at: START, end: START + 20 * MIN };

test('Q: Which activity is my lift? The one recorded while I lifted, not the ride after it or a Strava copy', () => {
  const ride = act({ id: 'r', type: 'Ride' });
  const strava = act({ id: 's', source: 'STRAVA' });
  const after = act({ id: 'a', start_date: '2026-12-21T14:10:00Z' });
  const brief = act({ id: 'b', start_date: '2026-12-21T13:48:00Z', elapsed_time: 300 });
  assert.equal(findActivity([ride, strava, after, brief, act()], workout)?.id, 'i1');
  assert.equal(findActivity([ride, strava, after], workout), null);
  assert.equal(findActivity(null, workout), null);
});

test('Q: Do the reps come in by themselves, and if not, what does it say? The key goes only to intervals.icu, in the header', async () => {
  const asked = [];
  const server = (acts: object[], file?: { byteLength: number } | null, status = 200) => async (url, o) => {
    asked.push([url, o.headers.Authorization]);
    return { ok: status === 200, status, json: async () => acts, arrayBuffer: async () => file };
  };
  const creds = { athlete: 'i9', key: 'made-up' };
  const got = await readWatch(creds, workout, { fetchFn: madeUp(server([act()], gzBuffer([seen(0, 12)]))) });
  assert.deepEqual([got.state, got.sets.length], ['found', 1]);
  assert.deepEqual(asked.map(([u]) => u), ['https://intervals.icu/api/v1/athlete/i9/activities?oldest=2026-12-20&newest=2026-12-22', 'https://intervals.icu/api/v1/activity/i1/file']);
  assert.ok(asked.every(([u, a]) => a === `Basic ${btoa('API_KEY:made-up')}` && !u.includes('made-up')));
  const state = async (...s: Parameters<typeof server>) => (await readWatch(creds, workout, { fetchFn: madeUp(server(...s)) })).state;
  assert.equal(await state([]), 'waiting');
  assert.equal(await state([act()], fitBuffer([])), 'no-sets');
  assert.equal(await state([act()], null, 401), 'key');
  assert.equal(await state([act()], null, 500), 'offline');
  assert.equal((await readWatch(creds, workout, { fetchFn: async () => { throw new Error('no signal'); } })).state, 'offline');
});

/** A finished workout as the page leaves it: weights moved on from the planned reps, waiting for the watch. */
function finished() {
  const store = new StrengthStore(memoryStorage(), START);
  const items = [{ ...WORKOUT.items[0], reps: 12 }, { ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 12, weight: 25 }];
  const w = { name: 'Day T', items };
  const session = { startedAt: START, endedAt: START + 20 * MIN, log: log() };
  const sum = summarize(w, session.log, DEFAULT_KIT, { startedAt: START, endedAt: session.endedAt, setsPlanned: 4 });
  store.setLifts({ 'goblet-squat': { weight: 25, reps: 12, guess: true } });
  const before = { ...store.lifts };
  store.addSession({ at: START, name: 'Day T', reps: sum.reps, upCount: sum.upCount, lifts: [] });
  store.setLifts(liftUpdates(w, nextForWorkout(w, session.log, DEFAULT_KIT), {}));
  store.setPrefs({ watched: pendingFrom({ session, workout: w, sum, before, after: store.lifts, kit: store.kit }) });
  return store;
}

test('Q: The plan said 12 and I got 8. Does saving the watch\'s count take back the raise?', () => {
  const store = finished();
  const raised = store.lifts['goblet-squat'].weight;
  assert.ok(raised > 25, 'the page had moved it up');
  const benchUp = { ...store.lifts['db-bench'] };
  saveReps(store, [{ i: 1, reps: 8 }]);
  assert.equal(store.lifts['goblet-squat'].weight, 25);
  assert.equal(store.lifts['goblet-squat'].reps, 9);
  assert.deepEqual(store.lifts['db-bench'], benchUp, 'the lift that made it still goes up');
  assert.equal(store.sessions[0].reps, 44);
  assert.equal(store.sessions[0].upCount, 1);
  assert.equal(store.data.watched, null);
  assert.equal(saveReps(store, []), null, 'a second tap does nothing');
});

test('Q: I set a weight by hand before the reps came. Is my weight left alone?', () => {
  const store = finished();
  store.setLifts({ 'goblet-squat': { weight: 40 } });
  const r = saveReps(store, [{ i: 1, reps: 8 }]);
  assert.deepEqual(r.kept, ['goblet-squat']);
  assert.equal(store.lifts['goblet-squat'].weight, 40);
});
