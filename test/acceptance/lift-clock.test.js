/**
 * A lifter coming back after a break, alone, the phone on the bench: what they ask, and what the page answers.
 * Rest or go? How long is left? What next, and how heavy? Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DAYS, EASY, resolveDay, nextDay, dayFromQuery, longAway, AWAY_DAYS } from '../../src/strength/program.js';
import { DEFAULT_KIT as kit, EXERCISES, LIGHT_DB } from '../../src/strength/library.js';
import { buildSteps, workSets } from '../../src/strength/planner.js';
import { leftSec, planMin } from '../../src/strength/pace.js';
import { Session, LONG_SET, longSetSec } from '../../src/strength/session.js';
import { liveView, programView, toText } from '../../src/strength/render.js';
import { repsAt, nextLoads, takeLoad, followSet } from '../../src/strength/next-load.js';
import { nextForWorkout } from '../../src/strength/progression.js';
import { loadHow, restWhy, minLeft, speechFor } from '../../src/strength/words.js';
import { parseHeard } from '../../src/strength/heard.js';

const T = Date.UTC(2026, 0, 5, 18);
const SEC = 1000;
const DAY = 86400000;
const easy = resolveDay(EASY, { kit });
const at = (o = {}) => ({ days: 3, phase: 'build', short: false, superset: true, kit, lifts: {}, sessions: [], startAt: T - DAY, now: T, ...o });
/** An easy day under way, and a way through it: Done, then the reps left. */
function under(workout = easy) {
  const s = new Session(buildSteps(workout, { kit, superset: true }));
  let now = T;
  s.start(now);
  const set = ({ reps = null, rir = 3 }                               = {}) => {
    now += 40 * SEC;
    s.done(now);
    if (reps != null) s.adjust({ reps });
    const row = s.log[s.pending] ?? null;
    if (row) { s.rir(rir, now); followSet(s, row, kit); }
    return row;
  };
  const to = (ex) => { while (s.step.ex !== ex || s.step.kind !== 'work' || s.phase !== 'set') { if (s.phase === 'set') set(); else s.skipRest(); } };
  return { s, set, to, now: () => now, wait: (sec) => { now += sec * SEC; return s.tick(now); } };
}

test('Q: "It has been weeks. What do I do?" The easy day is offered on top, one tap, and not once a lift is done', () => {
  const vm = programView(at());
  assert.equal(vm.easy.offer, true);
  assert.match(toText(vm), /\[Row ›\] First lift in a while\? Start easy: Easy day: full body, light, about \d+ min/);
  assert.equal(programView(at({ pick: EASY })).easy.offer, false, 'already on it');
  const lifted = (ago, more = {}) => [{ dayId: 'f3a', at: T - ago * DAY, setsDone: 20, ...more }];
  assert.equal(longAway(lifted(AWAY_DAYS - 1), T), false);
  assert.equal(longAway(lifted(AWAY_DAYS - 0.01), T), true, 'by the calendar: a few minutes earlier in the morning is still two weeks');
  assert.equal(longAway(lifted(AWAY_DAYS), T), true);
  assert.equal(programView(at({ sessions: lifted(1) })).easy.offer, false);
  assert.equal(dayFromQuery('?look=easy', 3), EASY, 'a link opens it');
});

test('Q: "Short, simple, few lifts." Five lifts, 30 to 60 minutes, one at a time, and the first needs no gear', () => {
  const vm = programView(at({ pick: EASY }));
  assert.equal(easy.items.length, 5);
  const [min, paired] = [false, true].map((superset) => planMin(buildSteps(easy, { superset, kit })));
  assert.ok(min === paired && min >= 30 && min <= 60, `${min} min`);
  assert.match(vm.today.header, /^Extra, not in the plan · Easy day · about \d+ min$/);
  assert.match(vm.today.meta, /13 sets$/);
  assert.match(vm.today.how, /^5 lifts, one at a time\. Rest 45 to 90 s between sets\.$/);
  assert.equal(easy.items[0].ex, 'bodyweight-squat');
  assert.ok(buildSteps(easy, { kit, superset: true }).every((s) => !s.pair), 'no pairs even with supersets on');
  assert.ok(easy.items.every((it) => EXERCISES[it.ex].load !== 'ez' && !EXERCISES[it.ex].kit.includes('legext')), 'no bar, no attachment');
});

test('Q: "Do I have to keep turning the dials?" Once: the light sets use the fixed pair, and the screen says so', () => {
  const dials = buildSteps(easy, { kit }).filter((s) => ['each', 'one'].includes(s.load) && !LIGHT_DB.includes(s.weight)).map((s) => s.weight);
  assert.deepEqual([...new Set(dials)], [20]);
  const warm = buildSteps(easy, { kit }).filter((s) => s.kind === 'warmup');
  assert.deepEqual(warm.map((s) => [s.ex, s.weight, s.of]), [['db-bench', 8, 1]]);
  assert.equal(loadHow(warm[0], kit), 'fixed pair: no dial');
  assert.equal(loadHow({ load: 'one', weight: 8 }, kit), 'fixed one: no dial');
  assert.equal(loadHow({ load: 'each', weight: 20 }, kit), '');
  assert.equal(buildSteps(easy, { kit: { ...kit, lightdb: false } }).some((s) => s.kind === 'warmup'), false);
});

test('Q: "Rest or go?" Rest counts down, the last ten seconds say get set, and the end has its own sound', () => {
  const g = under();
  g.set();
  const look = () => liveView(g.s.view(g.now()));
  assert.deepEqual([look().label, look().soon], ['Rest', false]);
  g.wait(34.9); // 45 s between the bodyweight sets that warm up
  assert.deepEqual([look().label, look().soon], ['Rest', false]);
  g.wait(0.1);
  assert.deepEqual([look().label, look().soon], ['Get set', true]);
  const [go] = g.wait(10);
  assert.equal(go.type, 'go');
  assert.equal(speechFor(go).chime, 'lift');
  assert.equal(look().screen, 'set');
});

test('Q: "Why am I standing around after squats with no weight?" 45 s between those, the full rest before and between the presses', () => {
  const rests = buildSteps(easy, { kit }).map((x) => [x.ex, x.kind, x.restSec]);
  assert.deepEqual(rests.filter(([ex]) => ex === 'bodyweight-squat').map(([, , r]) => r), [45, 45, 90]);
  assert.deepEqual(rests.filter(([ex, kind]) => ex === 'db-bench' && kind === 'work').map(([, , r]) => r), [90, 90, 90]);
});

test('Q: "I drifted off mid-set." It calls me back after 90 s, 150 s for one side at a time, once, and minutes later it stands still', () => {
  const g = under();
  const long = longSetSec(g.s.step);
  assert.ok(long >= LONG_SET.sec, 'and later for more reps than fit in it');
  assert.deepEqual(g.wait(long - 0.1), []);
  assert.equal(liveView(g.s.view(g.now())).long, '');
  assert.equal(g.wait(0.1)[0].type, 'set-long');
  assert.equal(liveView(g.s.view(g.now())).long, 'Still going?');
  assert.deepEqual(g.wait(300), []);
  assert.deepEqual(g.wait(300).map((e) => e.type), ['still']);
  g.set();
  g.s.skipRest();
  assert.deepEqual([g.wait(0), g.wait(89)], [[], []], 'the next set starts its own clock');
  g.to('row');
  g.wait(0);
  assert.deepEqual(g.wait(longSetSec(g.s.step) - 0.1), []);
  assert.equal(g.wait(0.1).length, 1);
});

test('Q: "Am I resting too long, or not enough?" The rest says why it is this long', () => {
  assert.match(restWhy(90), /^1:30 is enough: under a minute costs you a little, past 90\ss adds nothing clear\.$/);
  assert.match(restWhy(120), /studies see no clear extra gain/);
  assert.match(restWhy(60, { warm: true }), /light/);
  assert.match(restWhy(75, { pair: true }), /other lift/);
  assert.equal(restWhy(15, { pair: true }), '');
  assert.equal(restWhy(45), '', 'a short one after a set with no weight on it needs no reason');
  const g = under();
  g.to('row');
  g.set();
  assert.match(toText(liveView(g.s.view(g.now()))), /1:30 is enough/);
});

test('Q: "How long till I am done?" Minutes left lead the top bar, start at the promise and only go down', () => {
  const g = under();
  const min = () => leftSec(g.s, g.now()) / 60;
  assert.ok(Math.abs(min() - planMin(buildSteps(easy, { kit }))) <= 1, 'it starts where the start screen said');
  assert.match(toText(liveView(g.s.view(g.now()))), /^Top bar: \d+ min left · 0 of 13 sets/);
  let last = min();
  for (let n = 0; n < 40 && g.s.phase !== 'done'; n++) {
    if (g.s.phase === 'set') g.set(); else if (g.s.phase === 'rest') g.wait(g.s.view(g.now()).restLeftSec);
    assert.ok(min() <= last + 1e-6, `${min()} after ${last}`);
    last = min();
  }
  assert.deepEqual([g.s.phase, last], ['done', 0]);
  assert.deepEqual([minLeft(5), minLeft(60), minLeft(61)], ['1 min left', '1 min left', '2 min left']);
});

test('Q: "What is the next weight down, and how many reps?" Worked out from the set just done', () => {
  const row = (o ) => ({ kind: 'work', ex: 'db-bench', load: 'each', reps: 10, rir: 2, weight: 20, ...o });
  // Brzycki: 12 to failure at 20 lb is 37 - 25 x 17.5 / 20 = 15.1 at 17.5; less the 2 to keep
  assert.equal(repsAt(row(), 17.5), 13);
  assert.equal(repsAt(row(), 20), 10);
  assert.equal(repsAt(row(), 22.5), 6);
  assert.equal(repsAt(row({ reps: 6, rir: 0 }), 17.5), 7);
  assert.equal(repsAt(row({ reps: 20, rir: 4 }), 5), 20, 'never past the widened range');
  assert.equal(repsAt(row({ rir: null }), 17.5), null, 'reps left not answered');
  assert.equal(repsAt(row({ ex: 'goblet-squat', load: 'one' }), 17.5), null, 'the body is most of the load');
  assert.equal(repsAt(row({ ex: 'leg-extension', load: 'plates' }), 5), null);
});

test('Q: "Can I pick it with a tap?" A step down, the same, and a step up when the rule allows; the next set takes it', () => {
  const g = under();
  g.to('db-bench');
  const row = g.set({ rir: 4 });
  const loads = () => nextLoads(g.s, row, kit).map((l) => `${l.weight}x${l.reps}${l.on ? '*' : ''}`);
  assert.deepEqual(loads(), ['17.5x14', '20x10*', '22.5x9']);
  takeLoad(g.s, row, 22.5);
  assert.deepEqual(loads(), ['17.5x14', '20x10', '22.5x9*']);
  assert.deepEqual([g.s.next.weight, g.s.next.reps], [22.5, 9]);
  takeLoad(g.s, row, 20);
  assert.deepEqual(loads(), ['17.5x14', '20x10*', '22.5x9'], 'taken back, and still on offer');
  takeLoad(g.s, row, 17.5);
  assert.deepEqual([g.s.next.weight, g.s.next.reps, g.s.next.low, g.s.next.high], [17.5, 14, 8, 14], 'the range shown holds the reps asked for');
  g.to('row');
  const light = g.set({ rir: 4 });
  assert.deepEqual(nextLoads(g.s, light, kit).map((l) => l.weight), [12.5, 15], 'a light one stays light');
  g.to('curl');
  g.set(); g.s.skipRest();
  assert.deepEqual(nextLoads(g.s, g.set(), kit), [], 'nothing left of it');
});

test('Q: "I only got six." The next set drops a step by itself, with reps I can make; what I really lifted is what counts next time', () => {
  const g = under();
  g.to('db-bench');
  g.set({ reps: 6, rir: 0 });
  assert.deepEqual([g.s.next.weight, g.s.next.reps], [17.5, 7]);
  const next = nextForWorkout(easy, g.s.log, kit).find((n) => n.ex === 'db-bench');
  assert.equal(next.action, 'hold');
  const h = under();
  h.to('db-bench');
  h.s.done(h.now() + 1);
  h.s.adjust({ weight: 25 });
  const row = h.s.log[h.s.pending];
  h.s.rir(3, h.now() + 2);
  followSet(h.s, row, kit);
  assert.equal(h.s.next.weight, 25, 'a weight put right stays right for the next set');
});

test('Q: "What is the next weight down?" out loud is a question, not an order', () => {
  for (const t of ["what's the next weight down", 'next step down', 'what is one weight lighter']) assert.equal(parseHeard(t)?.type, 'down', t);
  assert.equal(parseHeard('lighter')?.type, 'lighter');
});

test('Q: "This one does not suit me." Two taps and it is gone, from a rest or mid-set, and Undo brings it back', () => {
  const g = under();
  g.to('row');
  const before = g.s.steps;
  const logged = g.s.log.length;
  const [ev] = g.s.dropLift(g.now());
  assert.deepEqual([ev.type, ev.next.ex, ev.ask, g.s.phase], ['rest-start', 'incline-press', false, 'rest']);
  assert.equal(g.s.log.length, logged, 'the set under way is not logged');
  assert.equal(g.s.view(g.now()).setsTotal, 11);
  g.s.undo();
  assert.deepEqual([g.s.steps, g.s.step.ex, g.s.phase, g.s.log.length], [before, 'row', 'set', logged]);
  g.set();
  g.s.dropLift(g.now());
  assert.equal(g.s.next.ex, 'incline-press', 'in a rest it is the lift that comes next');
  const r = new Session(buildSteps(easy, { kit }));
  r.dropLift(T);
  assert.deepEqual([r.phase, r.step.ex], ['ready', 'db-bench']);
  g.to('curl');
  assert.deepEqual(g.s.dropLift(g.now()).map((e) => e.type), ['finished'], 'the last one: that was the workout');
});

test('Q: "I tried two sets and stopped." The day is still there to do, and so is the offer', () => {
  const two = [{ dayId: 'f3a', at: T, setsDone: 2, setsPlanned: 22 }];
  assert.equal(nextDay(3, two), 'f3a');
  assert.equal(longAway(two, T), true);
  assert.equal(nextDay(3, [{ ...two[0], setsDone: 11 }]), 'f3b', 'half of it counts');
  assert.equal(nextDay(3, [{ dayId: 'f3a', at: T, coached: false, setsDone: 0 }]), 'f3b', 'marked done by hand counts');
  assert.equal(nextDay(3, [{ dayId: EASY, at: T, setsDone: 13, setsPlanned: 13 }]), 'f3a', 'the easy day is outside the week');
  assert.ok(DAYS[EASY].straight);
});

test('Q: "I did two of the eight lifts last night." The day is still to do, but nobody asks if I am back after a break', () => {
  const some = (setsDone) => [{ dayId: 'f3a', at: T - 86400000, setsDone, setsPlanned: 22 }];
  assert.equal(nextDay(3, some(6)), 'f3a', 'under half: it comes round again whole');
  assert.equal(longAway(some(6), T), false);
  assert.equal(longAway(some(3), T), false, 'one lift is enough to have lifted');
  assert.equal(longAway(some(2), T), true, 'barely touched is not');
  assert.equal(longAway([{ ...some(6)[0], at: T - AWAY_DAYS * 86400000 }], T), true, 'two weeks on it is a break');
  assert.equal(programView(at({ sessions: some(6) })).easy.offer, false);
});

test('Q: "I skipped it by mistake, and the page had closed." Undo still brings it back, and the sets done are safe', () => {
  const g = under();
  g.to('row');
  g.s.dropLift(g.now());
  const again = Session.restore(JSON.parse(JSON.stringify(g.s.snapshot())), { now: g.now() + SEC, savedAt: g.now() });
  again.undo(g.now() + SEC);
  assert.deepEqual([again.phase, again.step.ex, again.steps.length], ['set', 'row', buildSteps(easy, { kit }).length]);
  const old = Session.restore({ ...g.s.snapshot(), dropped: undefined, raised: undefined, chosen: undefined }, { now: g.now(), savedAt: g.now() });
  assert.deepEqual(old.undo(g.now()), [], 'a workout left open by an older version: nothing to bring back, and nothing breaks');
  assert.ok(old.view(g.now()).setsTotal > 0);
});

test('Q: "I skipped the next lift with 6 seconds left." There is a whole rest to set up the one after, and Undo gives back the lift, not the set', () => {
  const g = under();
  g.to('row');
  g.set(); g.s.skipRest(); g.set();
  const logged = g.s.log.length;
  const now = g.s.restEnd - 6 * SEC;
  g.s.dropLift(now);
  assert.equal(g.s.next.ex, 'curl');
  assert.ok(g.s.restEnd - now >= 75 * SEC);
  const [ev] = g.s.undo(now + SEC);
  assert.deepEqual([ev.type, g.s.phase, g.s.next.ex, g.s.log.length], ['lift-back', 'rest', 'incline-press', logged]);
  g.s.undo(now + 2 * SEC);
  assert.deepEqual([g.s.phase, g.s.log.length], ['set', logged - 1], 'then it is Undo Done again');
});

test('Q: "I told it lighter, then answered reps left." The weight I picked stays; only its reps follow', () => {
  const g = under();
  g.to('db-bench');
  g.s.done(g.now() + 1);
  const row = g.s.log[g.s.pending];
  g.s.setWeight('db-bench', 17.5);
  g.s.rir(1, g.now() + 2);
  followSet(g.s, row, kit);
  assert.deepEqual([g.s.next.weight, g.s.next.reps], [17.5, repsAt(row, 17.5)]);
  g.s.skipRest();
  g.set({ rir: 3 });
  assert.equal(g.s.next.weight, 17.5, 'and the set after follows what was lifted');
});

test('Q: "The phone slept in the middle of a set." It says it is paused when it wakes, once', () => {
  const g = under();
  g.s.tick(g.now());
  const late = g.now() + 600 * SEC;
  assert.deepEqual([1, 2, 3].flatMap((k) => g.s.tick(late + k * 250)).map((e) => e.type), ['still']);
});

test('Q: "From the bench: rest or go?" the first word says it, a set, a rest and the end each', () => {
  const { s, now } = under();
  assert.match(liveView(s.view(now())).label, /^Go · Set 1 of 3$/);
  s.done(now());
  assert.equal(liveView(s.view(now())).label, 'Rest');
  const last = under();
  last.to('curl');
  last.set({ rir: 3 });
  last.s.skipRest();
  last.s.done(last.now());
  const end = liveView(last.s.view(last.now()));
  assert.equal(end.screen, 'checkin');
  assert.equal(end.left, 'All sets done', 'no minutes left once the sets are');
});

test('Q: "Does it fit the TV with my phone on its side?" its own sheet, sized by the height that is really there', () => {
  const css = readFileSync(new URL('../../strength-wide.css', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');
  const sheets = [...page.matchAll(/href="([\w-]+\.css)"/g)].map((m) => m[1]);
  assert.ok(sheets.indexOf('strength-wide.css') > sheets.indexOf('strength.css'), 'after the sheet it changes');
  assert.doesNotMatch(css, /\d(?!d)vh/, "vh counts the room under Chrome's address bar; dvh does not");
  assert.equal(css.replace(/\/\*[\s\S]*?\*\//g, '').split('@media')[0].trim(), '', 'nothing here touches the phone held upright');
});

test('Q: "Does it fill my laptop and the TV without zooming?" the window decides the size, never the browser\'s zoom', () => {
  const css = readFileSync(new URL('../../strength-wide.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const [, k] = css.match(/--k: (min\(tan\(atan2\(100vw, 864px\)\), tan\(atan2\(100dvh, 491px\)\)\))/) ?? [];
  assert.ok(k, 'one drawing, as many times bigger as it fits both ways');
  assert.match(css, /zoom: var\(--k\)/);
  const raw = css.replace(/@media[^{]*/g, '').replace(/--(k|vw|dvh): [^;]+;/g, '');
  assert.doesNotMatch(raw, /\d(vw|dvh)\b/, 'inside the scaled page a bare vw or dvh is scaled twice: use var(--vw), var(--dvh)');
  assert.doesNotMatch(css, /@media \(orientation: landscape\) and \(max-height: 500px\)/, 'a tall window gets the wide layout too');
  const main = readFileSync(new URL('../../src/strength/main.js', import.meta.url), 'utf8');
  assert.match(css, /@media \(orientation: landscape\), \(min-width: 600px\) \{/);
  assert.doesNotMatch(main, /orientation: landscape/, 'the sheet alone knows what wide means: the page draws the same parts either way');
});
