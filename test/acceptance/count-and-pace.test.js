/**
 * The workout counts with the lifter and keeps their pace (ADR 0077). The cases, and what should happen in each, written before
 * the rules. A made-up lifter and made-up times throughout.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { RepCount, getInSec, repDrawn, ownRepSec, LEAD } from '../../src/strength/count.js';
import { Pace, planSec, setSec } from '../../src/strength/pace.js';
import { buildSteps } from '../../src/strength/planner.js';
import { Session } from '../../src/strength/session.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { filmFor, REPS_AFTER_SEC } from '../../src/strength/film.js';
import { parseHeard } from '../../src/strength/heard.js';
import { atOwnPace, fadeOf, teachLevel, stepsNow, cueFor } from '../../src/strength/teach.js';

const T0 = Date.UTC(2030, 0, 7, 12, 0); // made up
const sec = (s) => T0 + s * 1000;
const REP = 4; // the figure's rep: 2 down, half, 1 up, half
const set = (more = {}) => new RepCount({ ex: 'db-bench', reps: 12, side: false, ...more }, { now: T0 });
const at = (c, s) => c.view(sec(s));
/** When the first rep starts, for a set of this lift. */
const go = (ex = 'db-bench') => getInSec(ex);

/* ---------- the count ---------- */

test('a normal set: watch, 3-2-1, count in step with the figure, then the figure stops and the number holds', () => {
  const c = set();
  assert.equal(at(c, 0).state, 'watch');
  assert.equal(at(c, 0).left, go());
  assert.deepEqual([3, 2, 1].map((n) => { const v = at(c, go() - n + 0.01); return [v.state, v.left]; }), [['lead', 3], ['lead', 2], ['lead', 1]]);
  assert.deepEqual([at(c, go() + 0.1).state, at(c, go() + 0.1).n, at(c, go() + 0.1).of], ['follow', 0, 12]);
  assert.equal(at(c, go() + REP - 0.4).n, 1, 'a rep counts when the weight is back up, not when it starts');
  assert.equal(at(c, go() + REP - 0.6).n, 0);
  assert.equal(at(c, go() + 6 * REP + 1).n, 6);
  const end = at(c, go() + 12 * REP);
  assert.deepEqual([end.state, end.n, end.moving], ['finished', 12, false]);
  assert.equal(at(c, go() + 500).n, 12, 'it holds for as long as the set is open');
});

test('picking up two dumbbells and lying down is never counted: the time to get in is the lift’s own', () => {
  assert.ok(getInSec('db-bench') >= 15, 'sit, lie back, knees up, press');
  assert.ok(getInSec('incline-press') >= 15);
  assert.equal(getInSec('bodyweight-squat'), 10);
  for (const ex of Object.keys(EXERCISES)) assert.ok(getInSec(ex) >= 10 && getInSec(ex) <= 20, ex);
});

test('nothing counts while it says 3, 2, 1, and the figure stands still for it', () => {
  const c = set();
  for (let s = go() - LEAD + 0.05; s < go(); s += 0.1) assert.deepEqual([at(c, s).moving, at(c, s).n], [false, 0]);
  assert.equal(at(c, 2).moving, true, 'watching, it moves');
});

test('a slow set: they say the rep they are on and the count goes on from there', () => {
  const c = set();
  c.at(8, sec(go() + 11 * REP)); // the figure is at 11, they say eight
  assert.equal(at(c, go() + 11 * REP + 0.1).n, 8);
  assert.equal(at(c, go() + 11 * REP + 0.1).state, 'follow');
  assert.equal(at(c, go() + 15 * REP + 1).state, 'finished');
  const slow = set();
  slow.pace(1.25, sec(go() + 4 * REP)); // "slower" at 4
  assert.equal(at(slow, go() + 4 * REP + 0.1).n, 4, 'the count itself does not jump');
  assert.equal(at(slow, go() + 5 * REP).n, 4, 'and the next rep takes longer');
});

test('a late start: one word or one tap and it begins again at 3-2-1', () => {
  const c = set();
  c.again(sec(go() + 9));
  assert.deepEqual([at(c, go() + 9.01).state, at(c, go() + 9.01).left], ['lead', 3]);
  assert.deepEqual([at(c, go() + 12.1).state, at(c, go() + 12.1).n], ['follow', 0]);
});

test('ready before the countdown: "go" skips what is left of it', () => {
  const c = set();
  c.again(sec(2));
  assert.equal(at(c, 5.1).state, 'follow');
  c.again(sec(6));
  assert.equal(at(c, 6.1).left, 3);
});

test('the coach is still talking when the reps would start: the count waits for the end of the line', () => {
  const c = set();
  c.wait(sec(go() - 2)); // still speaking with 2 s to go
  assert.ok(at(c, go() - 2).left >= 3);
  const on = set();
  on.wait(sec(go() + 5));
  assert.equal(at(on, go() + 5).state, 'follow', 'but never stops a count that has begun');
});

test('one side at a time: the first side, time to change over, the second side', () => {
  const c = set({ ex: 'row', reps: 10, side: true });
  const g = getInSec('row');
  assert.equal(at(c, g + 5 * REP).side, 1);
  const between = at(c, g + 10 * REP + 1);
  assert.deepEqual([between.state, between.side], ['switch', 2]);
  assert.equal(between.left, 4, 'five seconds in all, the 3, 2, 1 in them');
  const two = c.view(sec(g + 10 * REP + 5 + REP));
  assert.equal(two.side, 2);
  assert.equal(at(c, g + 20 * REP + 20).state, 'finished');
  assert.equal(at(c, g + 20 * REP + 20).n, 10);
});

test('off: nothing counts, and on again starts at the 3-2-1', () => {
  const c = set();
  c.off();
  assert.equal(at(c, 40).state, 'off');
  c.again(sec(41));
  assert.equal(at(c, 41.1).state, 'lead');
});

test('stopping two short, three extra, skipping: the count writes nothing down', () => {
  const steps = buildSteps({ items: [{ ex: 'curl', sets: 2, reps: 12, low: 10, high: 15, weight: 15 }] }, { kit: DEFAULT_KIT, warmup: false });
  const s = new Session(steps);
  s.start(T0);
  const before = JSON.stringify(s.snapshot());
  const c = new RepCount(s.step, { now: T0 });
  for (let t = 0; t < 90; t += 0.25) at(c, t);
  assert.equal(JSON.stringify(s.snapshot()), before);
  s.done(sec(30)); // two short
  s.adjust({ reps: 10 });
  assert.equal(s.log[0].reps, 10);
});

test('the words for it', () => {
  for (const w of ['go', 'ready', 'start over']) assert.ok(['ready', 'recount'].includes(parseHeard(w)?.type), w);
  for (const w of ['stop counting', 'count off', 'no count', 'dont count']) assert.equal(parseHeard(w)?.type, 'countoff', w);
  for (const w of ['count', 'count with me', 'count on', 'start counting']) assert.equal(parseHeard(w)?.type, 'recount', w);
  assert.equal(parseHeard('slower')?.type, 'slower');
  assert.equal(parseHeard('faster')?.type, 'faster');
  assert.deepEqual(parseHeard('eight'), { type: 'number', n: 8 });
  for (const w of ['show me', 'show me how', 'how do i do this', 'how do i do it']) assert.equal(parseHeard(w)?.type, 'show', w);
  for (const w of ['shorter rests', 'short rests', 'rest less']) assert.equal(parseHeard(w)?.type, 'shortrests', w);
  for (const w of ['drop the last lift', 'drop the last one', 'skip the last lift']) assert.equal(parseHeard(w)?.type, 'droplast', w);
  assert.equal(parseHeard('keep going')?.type, 'resume');
});

/* ---------- the pace ---------- */

const DAY = { items: [['db-bench', 3], ['row', 3], ['incline-press', 2], ['curl', 2]].map(([ex, sets]) => ({ ex, sets, reps: 10, low: 8, high: 12, weight: 15 })) };
const steps = () => buildSteps(DAY, { kit: DEFAULT_KIT, warmup: false });

/** A made-up lifter walks a whole day. slow: seconds added to each set; at: something odd at a set, by number. @returns every finish time shown, and each offer */
function walk({ slow = 0, rest = 0, odd = {}, answer = null, paused = false } = {}) {
  const s = new Session(steps());
  let t = T0;
  const pace = new Pace(s.steps, t);
  const seen = [];
  const offers = [];
  const promise = pace.view(s, t).doneAt;
  const look = () => {
    pace.tick(s, t);
    const v = pace.view(s, t);
    if (seen.at(-1)?.doneAt !== v.doneAt) seen.push({ t, doneAt: v.doneAt, behindMin: v.behindMin });
    const o = pace.offer(s, t, { paused });
    if (o && offers.at(-1)?.id !== o.id) {
      offers.push(o);
      if (answer) pace.choose(s, answer, t);
    }
  };
  s.start(t);
  for (let n = 1; s.phase !== 'done'; n += 1) {
    const { step } = s;
    const long = setSec(step) + slow + (odd[n] ?? 0);
    for (let k = 0; k < long; k += 1) { t += 1000; look(); }
    s.done(t);
    if (s.phase === 'checkin') { s.rir(2, t); break; }
    s.rir(2, t);
    if (rest) s.addRest(rest, t);
    if (s.next.ex !== step.ex) s.addRest(30, t); // setting up the next lift
    while (s.phase === 'rest') { t += 1000; look(); s.tick(t); }
  }
  return { promise, end: t, seen, offers, sets: s.log.length };
}
const min = (ms) => ms / 60000;

test('the plan before the start: every set, rest and change of lift, at the figure’s pace', () => {
  const p = planSec(steps());
  assert.ok(p > 20 * 60 && p < 32 * 60, `${p / 60} min`);
  assert.ok(setSec({ ex: 'row', reps: 10, side: true }) > setSec({ ex: 'curl', reps: 10, side: false }) + 40, 'two sides take two sides');
});

test('kept to it: one finish time from start to end, true to two minutes, and never a word', () => {
  const r = walk();
  assert.ok(Math.abs(min(r.end - r.promise)) <= 2, `off by ${min(r.end - r.promise)} min`);
  assert.ok(r.seen.length <= 3, `the time moved ${r.seen.length - 1} times`);
  assert.deepEqual(r.offers, []);
  assert.ok(r.seen.every((v) => Math.abs(v.behindMin) < 3));
});

test('a slower lifter: it learns their own times and settles, without hopping about', () => {
  const r = walk({ slow: 15 });
  const half = r.seen.filter((v) => v.t < T0 + (r.end - T0) * 0.6).at(-1);
  assert.ok(Math.abs(min(half.doneAt - r.end)) <= 2.5, `past the middle it was ${min(half.doneAt - r.end)} min off`);
  assert.ok(r.seen.length <= 7, `${r.seen.length} different times`);
  for (let i = 1; i < r.seen.length; i += 1) assert.ok(r.seen[i].doneAt - r.seen[i - 1].doneAt >= 120000, 'it holds still for less than two minutes');
});

test('Q: "6:12, 6:13, 6:12?" The finish time never flips by a minute, before the start or after, whoever lifts', () => {
  for (const o of [{}, { slow: 4 }, { slow: -4 }, { odd: { 2: 50, 5: 70 } }, { rest: 20 }]) {
    const { seen } = walk(o);
    for (let i = 1; i < seen.length; i += 1) assert.ok(Math.abs(seen[i].doneAt - seen[i - 1].doneAt) >= 120000, `${JSON.stringify(o)}: moved ${min(seen[i].doneAt - seen[i - 1].doneAt)} min`);
  }
  const s = new Session(steps());
  const pace = new Pace(s.steps, T0);
  const first = pace.shown;
  for (let t = 0; t <= 100000; t += 5000) pace.hold(s.steps, T0 + t);
  assert.equal(pace.shown, first, 'under two minutes at the set-up screen leaves it alone');
});

test('six minutes on the phone in the middle of a set: said once, with two ways to get it back and one to leave it', () => {
  const r = walk({ odd: { 4: 360 } });
  assert.equal(r.offers.length, 1, 'once');
  const [o] = r.offers;
  assert.ok(o.behindMin >= 5 && o.behindMin <= 8, `${o.behindMin}`);
  assert.deepEqual(o.choices.map((c) => c.id), ['rests', 'last', 'keep']);
  assert.ok(o.choices.every((c) => c.doneAt), 'each says when it ends');
  assert.ok(o.choices[0].doneAt < o.choices[2].doneAt && o.choices[1].doneAt < o.choices[2].doneAt);
  assert.equal(r.seen.at(-1).behindMin >= 5, true, 'and it does not pretend afterwards');
});

test('a second long stop: a second word, because it slipped a lot more', () => {
  assert.equal(walk({ odd: { 3: 360, 6: 420 } }).offers.length, 2);
  assert.equal(walk({ odd: { 3: 360, 6: 60 } }).offers.length, 1, 'a minute more is not');
});

test('shorter rests are only ever their choice, and never under a minute', () => {
  const plain = walk({ odd: { 4: 360 } });
  const cut = walk({ odd: { 4: 360 }, answer: 'rests' });
  assert.equal(plain.sets, cut.sets);
  assert.ok(min(plain.end - cut.end) >= 1.5, `${min(plain.end - cut.end)} min back`);
  const s = new Session(steps());
  const p = new Pace(s.steps, T0);
  s.start(T0);
  s.done(sec(60));
  p.choose(s, 'rests', sec(61));
  assert.ok(s.steps.slice(s.i + 1, -1).every((x) => x.restSec >= 60));
  assert.equal(s.restSec, 90, 'the rest they are in stays');
});

test('dropping the last lift: its sets are gone, nothing else moves, and the rest under way is as it was', () => {
  const r = walk({ odd: { 4: 360 }, answer: 'last' });
  assert.equal(r.sets, 8);
  const s = new Session(steps());
  const p = new Pace(s.steps, T0);
  s.start(T0);
  s.done(sec(60));
  const end = s.restEnd;
  p.choose(s, 'last', sec(70));
  assert.equal(s.restEnd, end);
  assert.equal(s.steps.at(-1).ex, 'incline-press');
  assert.equal(s.steps.at(-1).restSec, 0);
});

test('near the end there is nothing left to give up: no offer with nothing in it', () => {
  assert.deepEqual(walk({ odd: { 10: 900 } }).offers, []);
});

test('something hurt, or they paused: the clock says nothing about being late', () => {
  assert.deepEqual(walk({ odd: { 4: 360 }, paused: true }).offers, []);
});

test('back after ten minutes away: a new finish time from now, and no blame for the gap', () => {
  const s = new Session(steps());
  const p = new Pace(s.steps, T0);
  s.start(T0);
  s.done(sec(60));
  p.tick(s, sec(61));
  const kept = p.keep();
  const later = sec(661);
  const back = Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: later, savedAt: sec(61) });
  const v = Pace.back(kept, back, later, { brief: false });
  assert.equal(v.view(back, later).behindMin, 0);
  assert.ok(min(v.view(back, later).doneAt - later) > 15);
  const quick = Pace.back(kept, back, sec(64), { brief: true });
  assert.equal(quick.promise, p.promise, 'a page that only loaded again keeps the promise');
  assert.ok(Pace.back(undefined, back, later, { brief: true }), 'a workout from before this has none');
});

test('a lift skipped: the finish time comes forward at once', () => {
  const s = new Session(steps());
  const p = new Pace(s.steps, T0);
  s.start(T0);
  s.done(sec(60));
  p.tick(s, sec(60));
  const before = p.view(s, sec(61)).doneAt;
  s.skipLift('incline-press', sec(62));
  p.tick(s, sec(62));
  assert.ok(min(before - p.view(s, sec(62)).doneAt) >= 3);
});

/* ---------- a lift they know: their own pace ---------- */

/** A day's work on some lifts, this many days ago. */
const did = (ago, ...lifts) => ({ at: T0 - ago * 86400000, lifts: lifts.map((ex) => ({ ex, done: 3, top: { 'db-bench': 20, curl: 10 }[ex] })) });

test('Q: "I know this one, do I still lift to the clock?" No: nothing counts, the number is the goal, and a quiet beat shows only each way down', () => {
  const c = set({ own: true });
  for (const s of [0, 3, 40, 300]) assert.deepEqual([at(c, s).state, at(c, s).n, at(c, s).moving], ['own', 0, true]);
  const drawn = (s, ex = 'db-bench') => repDrawn(at(c, s), ex);
  assert.ok(drawn(0.5) > 0 && drawn(1.5) > drawn(0.5) && drawn(1.99) <= 0.5, 'two seconds down, drawn as it goes');
  assert.equal(drawn(3), 0, 'and nothing to push up to');
  assert.equal(ownRepSec('db-bench'), 3, 'the plan expects two down, one up');
  c.again(sec(60), LEAD);
  assert.equal(at(c, 61).state, 'lead', '"count" still counts it');
});

test('Q: "When does it stop teaching me?" By workouts, lift by lift: a curl after three, a press after four, a squat or a hinge after five; a long gap brings it back', () => {
  assert.deepEqual(['curl', 'db-bench', 'row', 'bodyweight-squat', 'rdl'].map((ex) => fadeOf(ex)[1]), [3, 4, 4, 5, 5]);
  const steps = buildSteps({ items: [{ ex: 'db-bench', sets: 2, reps: 10, low: 8, high: 12, weight: 20 }, { ex: 'curl', sets: 2, reps: 10, low: 8, high: 12, weight: 10 }], straight: true }, { kit: DEFAULT_KIT });
  const days = [2, 5, 8].map((d) => did(d, 'db-bench', 'curl'));
  const own = (sessions) => [...new Set(atOwnPace(steps, sessions, T0).filter((s) => s.own).map((s) => s.ex))];
  assert.deepEqual(own(days), ['curl']);
  assert.deepEqual(own([...days, did(11, 'db-bench', 'curl'), did(14, 'db-bench', 'curl')]), ['curl'], 'on the bench the count is heard, not seen: it stays');
  assert.deepEqual(own(days.map((s) => ({ ...s, at: s.at - 40 * 86400000 }))), [], 'five weeks away: the help is back');
  assert.ok(planSec(atOwnPace(steps, days, T0)) < planSec(steps), 'and the finish time knows it');
});

test('Q: "Will it hold my old count against me?" Each set says how it was done, so the two are never compared', () => {
  const s = new Session(buildSteps({ items: [{ ex: 'db-bench', sets: 3, reps: 10, low: 8, high: 12, weight: 20 }], straight: true }, { kit: DEFAULT_KIT, warmup: false }));
  s.start(T0);
  s.by = 'count';
  s.done(sec(60));
  s.skipRest(sec(70));
  s.by = 'own';
  s.done(sec(120));
  assert.deepEqual(s.log.map((l) => l.by), ['count', 'own']);
});

test('Q: "Got it, get out of my face." It goes for today and proves nothing: tomorrow it is back, a little less each workout', () => {
  const step = { ex: 'db-bench', set: 1 };
  const steps = (t) => stepsNow('db-bench', t).length;
  const on = (days, o) => teachLevel('db-bench', Array.from({ length: days }, (_, k) => did(3 * k + 2, 'db-bench')), T0, o);
  const now = on(1, { hid: T0 - 60000 });
  assert.deepEqual([now.level, now.hidden], [1, true], 'hidden, and still as new as before');
  assert.equal(steps(now), 0);
  assert.equal(cueFor(step, now), '', 'the coach leaves it too');
  const next = teachLevel('db-bench', [did(2, 'db-bench')], T0 + 86400000, { hid: T0 });
  assert.deepEqual([next.level, next.hidden], [1, false]);
  assert.equal(steps(next), 3);
  const shown = (t) => { const f = filmFor('db-bench', { ...t, room: 90 }); return new Set(Array.from({ length: 300 }, (_, k) => f.step(k / 10)).filter((k) => k >= 0)).size; };
  assert.deepEqual([on(1), on(3), on(4), now].map(shown), [3, 1, 0, 0], 'all of the lesson, then only the point that matters most, then clean reps');
  assert.equal(steps(on(4)), 0, 'then nothing unless asked');
  assert.equal(on(4, { weight: 25 }).level, 2, 'a quarter heavier than last time: a little of it is back');
  assert.equal(on(4, { weight: 22.5 }).level, 3, 'one small step up is not');
  for (const words of ['got it', 'okay got it', 'skip the video']) assert.equal(parseHeard(words)?.type, 'gotit', words);
  assert.equal(parseHeard('got it all'), null);
});

test('Q: "Does the lesson keep me waiting?" Never: a rest too short for all of it gets the point that matters, a shorter one none', () => {
  const at = (room) => filmFor('db-bench', { level: 1, room });
  for (const room of [90, 30, 20, 15, 8]) assert.ok(at(room).sec <= Math.max(0, room - REPS_AFTER_SEC), `${room} s of rest`);
  assert.ok(at(90).sec > at(25).sec && at(25).sec > at(15).sec && at(8).sec === 0);
  assert.match(at(8).svg(1), /^<svg/, 'clean reps from the first second');
});
