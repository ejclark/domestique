/**
 * The pilot rehearsal (Dec 22): one whole lift and one whole ride, start to saved, with the phone closing the page
 * midway. The rehearsals themselves run in a browser (tools/e2e/pilot.mjs); these hold the pieces.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../../src/strength/session.js';
import { buildSteps } from '../../src/strength/planner.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { memoryStorage } from '../../src/strength/store.js';
import { summarize } from '../../src/strength/summary.js';
import { keepOpen, loadOpen, dropOpen, reopen, openLines } from '../../src/strength/open-lift.js';
import { gym, WORKOUT } from '../strength/buddy-gym.js';
import { Coach } from '../../src/coach.js';
import { Plan, PLANS, quickSteps } from '../../src/plan.js';
import { Workout } from '../../src/workout.js';
import { StepLog } from '../../src/story.js';
import { Difficulty } from '../../src/difficulty.js';
import { knownPlace, missingSensors, placeOf, placeSaid, putBack, sensorsSaid } from '../../src/ride-place.js';
import { platformNotes } from '../../src/platform-note.js';

const MIN = 60000;

/** A lift with two sets done, a minute each, the second one's rest just begun. */
function halfway() {
  const s = new Session(buildSteps(WORKOUT, { superset: false, kit: DEFAULT_KIT, warmup: false }));
  s.start(0);
  s.done(1 * MIN);
  s.skipRest();
  s.done(3 * MIN);
  return s;
}
const run = (session) => ({ session, workout: WORKOUT, dayId: 'a', watch: false });

test('Q: Chrome closed on me between sets. Is my workout still there?', () => {
  const store = memoryStorage();
  const s = halfway();
  keepOpen(store, run(s), 3 * MIN);
  const open = loadOpen(store);
  const lines = openLines(open, 63 * MIN);
  assert.equal(lines.title, 'Day T is still open');
  assert.match(lines.sub, /^2 of 4 sets done, left 60 minutes ago\.$/);
  assert.equal(lines.on.ex, s.next.ex, 'and which set comes next');
  const back = reopen(open, 63 * MIN);
  assert.deepEqual(back.log, s.log, 'every set, with its weight and reps');
  assert.equal(back.phase, 'rest', 'a rest to find the weights in');
  assert.equal(back.view(63 * MIN).elapsedSec, 180, 'the hour away is not workout time');
  back.skipRest();
  assert.equal(back.phase, 'set');
  assert.equal(back.step.ex, s.next.ex, 'and the same set comes next');
});

test('Q: How long was my workout? The hour the page was closed does not count', () => {
  const store = memoryStorage();
  keepOpen(store, run(halfway()), 3 * MIN);
  const back = reopen(loadOpen(store), 63 * MIN);
  const sum = summarize(WORKOUT, back.log, DEFAULT_KIT, { startedAt: back.startedAt, endedAt: 70 * MIN, setsPlanned: 4, awayMs: back.awayMs });
  assert.equal(sum.minutes, 10);
});

test('A workout not begun, finished or deleted leaves nothing open, and a damaged one is not offered', () => {
  const store = memoryStorage();
  keepOpen(store, run(new Session(buildSteps(WORKOUT, { superset: false, kit: DEFAULT_KIT, warmup: false }))), 0);
  assert.equal(loadOpen(store), null);
  keepOpen(store, run(halfway()), 3 * MIN);
  dropOpen(store);
  assert.equal(loadOpen(store), null);
  store.setItem('domestique:strength:open', '{"session":{"i":3}}');
  assert.equal(loadOpen(store), null);
});

test('Q: The first weight is a guess and too light. Can I just say so before I lift?', async () => {
  const g = gym({ warmup: true });
  await g.wait(12);
  await g.say('make it 35 pounds');
  await g.wait(6);
  const squat = g.session.steps.filter((s) => s.ex === 'goblet-squat');
  assert.deepEqual(squat.map((s) => s.weight), [17.5, 25, 35, 35], 'the warm-ups follow the weight');
  assert.ok(g.spoken.some((s) => /35 pounds\. Warm up with one dumbbell, 17\.5 pounds/.test(s.text)), g.spoken.map((s) => s.text).join(' / '));
});

test('Q: Something hurt, I paused, and Chrome closed. Does it start the next set on me when I come back?', async () => {
  const g = gym();
  await g.say('ready', { settle: 6 });
  await g.wait(20);
  await g.say('my shoulder hurts', { settle: 8 });
  const { paused } = g.b;
  assert.equal(paused?.why, 'pain');
  const store = memoryStorage();
  keepOpen(store, { ...run(g.session), paused }, g.now());
  const open = loadOpen(store);
  const back = gym();
  Object.assign(back.session, reopen(open, back.now()));
  back.b.queue = [];
  back.b.again(open.paused);
  await back.wait(600);
  assert.equal(back.session.phase, 'rest', back.all());
  assert.match(back.all(), /Paused\. Say carry on, or finish\./);
});

/* ---------- the ride ---------- */

/** A stand-in for Workout: what ride-place.js reads and writes, without the page. */
function workoutAt(idx, inStep) {
  const w = { coach: new Coach({ mode: 'power' }), plan: new Plan(PLANS.threshold.steps), running: 'threshold', level: new Difficulty(1), log: new StepLog(), vo2At: 0, demo: false, enterStep() {
    const s = this.plan.current();
    Object.assign(this.coach, s.kind === 'rest' ? { low: 0, high: 110 } : { low: 190, high: 210 });
  } };
  w.coach.anchors = { hr: 190, power: 200 };
  Object.assign(w.plan, { idx, inStep });
  w.enterStep();
  return w;
}
const work2 = PLANS.threshold.steps.findIndex((s) => s.kind === 'work' && s.rep === 2);
const work1 = PLANS.threshold.steps.findIndex((s) => s.kind === 'work' && s.rep === 1);

test('Q: The phone closed Chrome in interval 2 of 3. Does Resume know where I was?', () => {
  const place = JSON.parse(JSON.stringify(placeOf(workoutAt(work2, 5 * MIN)))); // through the phone's store
  assert.ok(knownPlace(place));
  const samples = [
    ...Array.from({ length: 480 }, () => ({ watts: 200, hr: 168, step: work1 })),
    ...Array.from({ length: 300 }, () => ({ watts: 196, hr: 170, step: work2 })),
    { watts: 0, hr: 120 }, // stopped: in no step, so it drags no average down
  ];
  const w = workoutAt(0, 0);
  putBack(w, 0, place, samples);
  assert.equal(w.plan.idx, work2);
  assert.equal(w.plan.left(), 3 * MIN);
  assert.equal(Math.round(w.log.avg(work1).watts), 200, 'interval 1 still counts');
  assert.equal(w.repSum / w.repN, 196, 'and so do the five minutes of interval 2');
  assert.equal(placeSaid(w), 'Interval 2 of 3, 3 minutes left, 190 to 210 watts.');
});

test('A free ride or a plan this app no longer has goes back to a free ride', () => {
  assert.equal(placeOf({ plan: null, coach: {} }), null);
  assert.equal(knownPlace(null), false);
  assert.equal(knownPlace({ plan: 'gone', idx: 0, ms: [1] }), false);
  assert.equal(knownPlace({ plan: 'threshold', idx: 0, ms: [1, 2] }), false, 'rewritten since');
});

test('Q: I nudged this interval up two watts. Is it still up when I come back, and is my own band still mine?', () => {
  const was = workoutAt(work2, MIN);
  was.coach.setBand('power', 192, 212);
  was.saved = { low: 150, high: 170 };
  const place = JSON.parse(JSON.stringify(placeOf(was)));
  const w = workoutAt(0, 0);
  putBack(w, 0, place, []);
  assert.deepEqual([w.coach.low, w.coach.high], [192, 212]);
  for (const p of [place, { ...place, ms: [1] }]) { // the second: a version whose workout has other steps
    const page = { start() { this.began = this.saved; this.plan = this.plan ?? null; }, freeRidden() {}, plan: null };
    try { Workout.prototype.pickUp.call(page, was.coach, 0, p, []); } catch { /* putBack needs the whole page */ }
    assert.deepEqual(page.began, { low: 150, high: 170 }, 'not the step\'s, which the settings hold by now');
  }
});

test('A practice ride has a place too, on its short version of the workout', () => {
  const short = { plan: 'vo2', idx: 3, ms: quickSteps(PLANS.vo2.steps).map((s) => s.sec * 1000) };
  assert.equal(knownPlace(short), false, 'the whole workout has more steps');
  assert.ok(knownPlace({ ...short, quick: true }));
  assert.equal(placeOf(Object.assign(workoutAt(1, 0), { demo: true })).quick, true);
});

test('An interval ridden at an eased target is still judged by that target after Resume', () => {
  const was = workoutAt(work2, MIN);
  was.plan.steps[work1].lift = 0.98;
  was.level = new Difficulty(1.02);
  const w = workoutAt(0, 0);
  putBack(w, 0, JSON.parse(JSON.stringify(placeOf(was))), []);
  assert.equal(w.plan.steps[work1].lift, 0.98);
  assert.equal(w.plan.steps[work2].lift, 1.02);
  const { lift, ...older } = placeOf(was);
  assert.ok(lift && knownPlace(older));
  putBack(workoutAt(0, 0), 0, older, []);
});

test('A workout already finished stays finished', () => {
  const was = workoutAt(PLANS.threshold.steps.length - 1, 0);
  was.plan.done = true;
  const w = workoutAt(0, 0);
  putBack(w, 0, placeOf(was), []);
  assert.ok(w.plan.done);
  assert.match(placeSaid(w), /workout is done/i);
});

test('Q: I am back on the bike and it reads nothing. What do I tap?', () => {
  const samples = [{ watts: 180, hr: null }, { watts: 0, hr: 140 }];
  assert.deepEqual(missingSensors(samples, {}), ['power', 'hr']);
  assert.deepEqual(missingSensors(samples, { power: 5 }), ['hr'], 'one that reconnected by itself asks for nothing');
  assert.deepEqual(missingSensors([{ watts: 180, hr: null }], {}), ['power'], 'never one the ride did not have');
  assert.equal(sensorsSaid(['power', 'hr']), 'Tap power pedals and heart rate strap at the top of the screen to connect.');
  const notes = platformNotes({ voice: 'ok', wake: 'ok', sensors: ['power', 'hr'], riding: true });
  assert.deepEqual(notes.map((n) => [n.text, n.action]), [['Power pedals: tap to connect', 'power'], ['Heart rate strap: tap to connect', 'hr']]);
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'ok', sensors: ['hr'], riding: false }), []);
});
